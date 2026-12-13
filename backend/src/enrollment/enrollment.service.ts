
import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { EnrollCourseDto } from './dto/enroll-course.dto.js';

@Injectable()
export class EnrollmentService {
  constructor(private prisma: PrismaService) {}

  // Student: Enroll in a course using its code
  async enroll(userId: number, dto: EnrollCourseDto, role = 'Student') {
    let studentId: number;
    let course;
    if (role === 'Faculty') {
      if (!dto.courseId || !dto.studentId) {
        throw new NotFoundException('Course and student are required.');
      }
      const faculty = await this.prisma.faculty.findUnique({ where: { userId } });
      if (!faculty) throw new NotFoundException('Faculty profile not found.');
      course = await this.prisma.course.findFirst({
        where: { courseId: dto.courseId, facultyId: faculty.facultyId },
      });
      const student = await this.prisma.student.findUnique({
        where: { studentId: dto.studentId },
      });
      if (!student) throw new NotFoundException('Student not found.');
      studentId = student.studentId;
    } else {
      const student = await this.prisma.student.findUnique({ where: { userId } });
      if (!student) throw new NotFoundException('Student profile not found.');
      studentId = student.studentId;
      course = dto.courseId
        ? await this.prisma.course.findUnique({ where: { courseId: dto.courseId } })
        : dto.code
          ? await this.prisma.course.findUnique({ where: { code: dto.code } })
          : null;
    }

    if (!course) throw new NotFoundException('Course not found.');

    const existingEnrollment = await this.prisma.enrollment.findUnique({
      where: {
        studentId_courseId: {
          studentId,
          courseId: course.courseId,
        },
      },
    });

    if (existingEnrollment?.status === 'Active') {
      throw new ConflictException(
        'You are already enrolled in this course.',
      );
    }

    if (existingEnrollment?.status === 'Dropped') {
      return this.prisma.enrollment.update({
        where: {
          enrollmentId: existingEnrollment.enrollmentId,
        },
        data: {
          status: 'Active',
        },
        include: {
          course: true,
        },
      });
    }

    return this.prisma.enrollment.create({
      data: {
        studentId,
        courseId: course.courseId,
        status: 'Active',
      },
      include: {
        course: true,
      },
    });
  }

  // Student: View their enrolled courses
  async findMyCourses(userId: number) {
    const student = await this.prisma.student.findUnique({
      where: { userId },
    });

    if (!student) {
      throw new NotFoundException('Student profile not found.');
    }

    return this.prisma.enrollment.findMany({
      where: {
        studentId: student.studentId,
        status: 'Active',
      },
      include: {
        course: true,
      },
      orderBy: {
        enrolledAt: 'desc',
      },
    });
  }

  async findAll(userId: number, role: string) {
    const where =
      role === 'Admin'
        ? {}
        : role === 'Faculty'
          ? { status: 'Active' as const, course: { faculty: { userId } } }
          : { status: 'Active' as const, student: { userId } };
    const rows = await this.prisma.enrollment.findMany({
      where,
      include: { course: true, student: true },
      orderBy: { enrolledAt: 'desc' },
    });
    return rows.map((row) => ({
      ...row,
      id: row.enrollmentId,
      course: {
        ...row.course,
        id: row.course.courseId,
        name: row.course.title,
      },
    }));
  }

  async removeEnrollment(userId: number, role: string, enrollmentId: number) {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { enrollmentId },
      include: { course: { include: { faculty: true } }, student: true },
    });
    if (!enrollment) throw new NotFoundException('Enrollment not found.');
    if (role === 'Faculty' && enrollment.course.faculty.userId !== userId) {
      throw new NotFoundException('Enrollment not found.');
    }
    if (role === 'Student' && enrollment.student.userId !== userId) {
      throw new NotFoundException('Enrollment not found.');
    }
    return this.prisma.enrollment.delete({ where: { enrollmentId } });
  }

  // Student: View assignments, assignment files,
  // own submission files, and grades in an enrolled course
  async findCourseAssignments(userId: number, courseId: number) {
    const student = await this.prisma.student.findUnique({
      where: { userId },
      select: {
        studentId: true,
      },
    });

    if (!student) {
      throw new NotFoundException('Student profile not found.');
    }

    const enrollment = await this.prisma.enrollment.findUnique({
      where: {
        studentId_courseId: {
          studentId: student.studentId,
          courseId,
        },
      },
      include: {
        course: {
          include: {
            assignments: {
              orderBy: {
                createdAt: 'desc',
              },
              select: {
                assignmentId: true,
                courseId: true,
                title: true,
                description: true,
                dueDate: true,
                courseWeightPercentage: true,
                createdAt: true,

                // Faculty-uploaded assignment files
                assignmentFiles: {
                  select: {
                    assignmentFileId: true,
                    assignmentId: true,
                    fileName: true,
                    uploadedAt: true,
                  },
                  orderBy: {
                    uploadedAt: 'desc',
                  },
                },

                // Only retrieve this student's submission
                submissions: {
                  where: {
                    studentId: student.studentId,
                  },
                  select: {
                    submissionId: true,
                    assignmentId: true,
                    studentId: true,
                    fileName: true,
                    submittedAt: true,
                    status: true,

                    // Grade is null when the submission
                    // has not been graded yet
                    grading: {
                      select: {
                        gradeId: true,
                        score: true,
                        remarks: true,
                        feedback: true,
                        gradedAt: true,

                        // Individual rubric scores
                        rubricScores: {
                          select: {
                            rubricScoreId: true,
                            pointsAwarded: true,
                            rubric: {
                              select: {
                                rubricId: true,
                                criterionName: true,
                                maxPoints: true,
                                weightPercentage: true,
                              },
                            },
                            performanceLevel: {
                              select: {
                                performanceLevelId: true,
                                levelName: true,
                                minimumPercentage: true,
                                maximumPercentage: true,
                                description: true,
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!enrollment || enrollment.status !== 'Active') {
      throw new NotFoundException('Active enrollment not found.');
    }

    // Return one submission belonging to the authenticated student
    // and rename its grading relation to grade.
    return {
      ...enrollment.course,
      assignments: enrollment.course.assignments.map(
        ({ submissions, ...assignment }) => {
          const submission = submissions[0] ?? null;

          return {
            ...assignment,
            mySubmission: submission
              ? {
                  submissionId: submission.submissionId,
                  assignmentId: submission.assignmentId,
                  studentId: submission.studentId,
                  fileName: submission.fileName,
                  submittedAt: submission.submittedAt,
                  status: submission.status,
                  grade: submission.grading ?? null,
                }
              : null,
          };
        },
      ),
    };
  }

  // Faculty: View students enrolled in their course
  async findCourseStudents(userId: number, courseId: number) {
    const faculty = await this.prisma.faculty.findUnique({
      where: { userId },
    });

    if (!faculty) {
      throw new NotFoundException('Faculty profile not found.');
    }

    const course = await this.prisma.course.findFirst({
      where: {
        courseId,
        facultyId: faculty.facultyId,
      },
    });

    if (!course) {
      throw new NotFoundException('Course not found.');
    }

    return this.prisma.enrollment.findMany({
      where: {
        courseId,
        status: 'Active',
      },
      include: {
        student: true,
      },
      orderBy: {
        enrolledAt: 'desc',
      },
    });
  }

  // Student: Drop an enrolled course
  async dropCourse(userId: number, courseId: number) {
    const student = await this.prisma.student.findUnique({
      where: { userId },
    });

    if (!student) {
      throw new NotFoundException('Student profile not found.');
    }

    const enrollment = await this.prisma.enrollment.findUnique({
      where: {
        studentId_courseId: {
          studentId: student.studentId,
          courseId,
        },
      },
    });

    if (!enrollment || enrollment.status !== 'Active') {
      throw new NotFoundException('Active enrollment not found.');
    }

    return this.prisma.enrollment.update({
      where: {
        enrollmentId: enrollment.enrollmentId,
      },
      data: {
        status: 'Dropped',
      },
    });
  }
}
