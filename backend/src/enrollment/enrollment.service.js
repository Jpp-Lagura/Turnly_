var __esDecorate = (this && this.__esDecorate) || function (ctor, descriptorIn, decorators, contextIn, initializers, extraInitializers) {
    function accept(f) { if (f !== void 0 && typeof f !== "function") throw new TypeError("Function expected"); return f; }
    var kind = contextIn.kind, key = kind === "getter" ? "get" : kind === "setter" ? "set" : "value";
    var target = !descriptorIn && ctor ? contextIn["static"] ? ctor : ctor.prototype : null;
    var descriptor = descriptorIn || (target ? Object.getOwnPropertyDescriptor(target, contextIn.name) : {});
    var _, done = false;
    for (var i = decorators.length - 1; i >= 0; i--) {
        var context = {};
        for (var p in contextIn) context[p] = p === "access" ? {} : contextIn[p];
        for (var p in contextIn.access) context.access[p] = contextIn.access[p];
        context.addInitializer = function (f) { if (done) throw new TypeError("Cannot add initializers after decoration has completed"); extraInitializers.push(accept(f || null)); };
        var result = (0, decorators[i])(kind === "accessor" ? { get: descriptor.get, set: descriptor.set } : descriptor[key], context);
        if (kind === "accessor") {
            if (result === void 0) continue;
            if (result === null || typeof result !== "object") throw new TypeError("Object expected");
            if (_ = accept(result.get)) descriptor.get = _;
            if (_ = accept(result.set)) descriptor.set = _;
            if (_ = accept(result.init)) initializers.unshift(_);
        }
        else if (_ = accept(result)) {
            if (kind === "field") initializers.unshift(_);
            else descriptor[key] = _;
        }
    }
    if (target) Object.defineProperty(target, contextIn.name, descriptor);
    done = true;
};
var __runInitializers = (this && this.__runInitializers) || function (thisArg, initializers, value) {
    var useValue = arguments.length > 2;
    for (var i = 0; i < initializers.length; i++) {
        value = useValue ? initializers[i].call(thisArg, value) : initializers[i].call(thisArg);
    }
    return useValue ? value : void 0;
};
import { Injectable, NotFoundException, ConflictException, } from '@nestjs/common';
let EnrollmentService = (() => {
    let _classDecorators = [Injectable()];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    var EnrollmentService = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            EnrollmentService = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        prisma;
        constructor(prisma) {
            this.prisma = prisma;
        }
        // Student: Enroll in a course using its code
        async enroll(userId, dto, role = 'Student') {
            let studentId;
            let course;
            if (role === 'Faculty') {
                if (!dto.courseId || !dto.studentId) {
                    throw new NotFoundException('Course and student are required.');
                }
                const faculty = await this.prisma.faculty.findUnique({ where: { userId } });
                if (!faculty)
                    throw new NotFoundException('Faculty profile not found.');
                course = await this.prisma.course.findFirst({
                    where: { courseId: dto.courseId, facultyId: faculty.facultyId },
                });
                const student = await this.prisma.student.findUnique({
                    where: { studentId: dto.studentId },
                });
                if (!student)
                    throw new NotFoundException('Student not found.');
                studentId = student.studentId;
            }
            else {
                const student = await this.prisma.student.findUnique({ where: { userId } });
                if (!student)
                    throw new NotFoundException('Student profile not found.');
                studentId = student.studentId;
                course = dto.courseId
                    ? await this.prisma.course.findUnique({ where: { courseId: dto.courseId } })
                    : dto.code
                        ? await this.prisma.course.findUnique({ where: { code: dto.code } })
                        : null;
            }
            if (!course)
                throw new NotFoundException('Course not found.');
            const existingEnrollment = await this.prisma.enrollment.findUnique({
                where: {
                    studentId_courseId: {
                        studentId,
                        courseId: course.courseId,
                    },
                },
            });
            if (existingEnrollment?.status === 'Active') {
                throw new ConflictException('You are already enrolled in this course.');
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
        async findMyCourses(userId) {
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
        async findAll(userId, role) {
            const where = role === 'Admin'
                ? {}
                : role === 'Faculty'
                    ? { status: 'Active', course: { faculty: { userId } } }
                    : { status: 'Active', student: { userId } };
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
        async removeEnrollment(userId, role, enrollmentId) {
            const enrollment = await this.prisma.enrollment.findUnique({
                where: { enrollmentId },
                include: { course: { include: { faculty: true } }, student: true },
            });
            if (!enrollment)
                throw new NotFoundException('Enrollment not found.');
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
        async findCourseAssignments(userId, courseId) {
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
                assignments: enrollment.course.assignments.map(({ submissions, ...assignment }) => {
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
                }),
            };
        }
        // Faculty: View students enrolled in their course
        async findCourseStudents(userId, courseId) {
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
        async dropCourse(userId, courseId) {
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
    };
    return EnrollmentService = _classThis;
})();
export { EnrollmentService };
