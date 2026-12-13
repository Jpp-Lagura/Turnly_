import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { EnrollmentService } from './enrollment.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('EnrollmentService', () => {
  let service: EnrollmentService;
  let prisma: {
    course: { findUnique: ReturnType<typeof vi.fn>; findFirst: ReturnType<typeof vi.fn> };
    faculty: { findUnique: ReturnType<typeof vi.fn> };
    student: { findUnique: ReturnType<typeof vi.fn>; create: ReturnType<typeof vi.fn> };
    user: { findUnique: ReturnType<typeof vi.fn> };
    department: { upsert: ReturnType<typeof vi.fn> };
    enrollment: {
      findUnique: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
  };

  beforeEach(async () => {
    prisma = {
      course: { findUnique: vi.fn(), findFirst: vi.fn() },
      faculty: { findUnique: vi.fn() },
      student: { findUnique: vi.fn(), create: vi.fn() },
      user: { findUnique: vi.fn() },
      department: { upsert: vi.fn() },
      enrollment: {
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [EnrollmentService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<EnrollmentService>(EnrollmentService);
  });

  it('allows Admin to assign a student to any course and auto-creates a missing Student profile from userId', async () => {
    prisma.course.findUnique.mockResolvedValue({ courseId: 5, code: 'CS101', title: 'Intro CS' });
    prisma.student.findUnique.mockResolvedValue(null);
    prisma.user.findUnique.mockResolvedValue({
      userId: 12,
      name: 'Lin Chen',
      email: 'lin@school.edu',
      role: 'Student',
    });
    prisma.department.upsert.mockResolvedValue({ departmentId: 1, departmentName: 'General' });
    prisma.student.create.mockResolvedValue({ studentId: 33, userId: 12, name: 'Lin Chen' });
    prisma.enrollment.findUnique.mockResolvedValue(null);
    prisma.enrollment.create.mockResolvedValue({
      enrollmentId: 91,
      studentId: 33,
      courseId: 5,
      status: 'Active',
    });

    const result = await service.enroll(1, { courseId: 5, userId: 12 }, 'Admin');

    expect(prisma.student.create).toHaveBeenCalledWith({
      data: { userId: 12, name: 'Lin Chen', departmentId: 1 },
    });
    expect(result).toMatchObject({ id: 91, enrollmentId: 91, studentId: 33, courseId: 5 });
  });

  it('allows Faculty to enroll a student into an owned course and blocks unowned courses', async () => {
    prisma.faculty.findUnique.mockResolvedValue({ facultyId: 4, userId: 20 });
    prisma.course.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.enroll(20, { courseId: 99, studentId: 8 }, 'Faculty'),
    ).rejects.toThrow(NotFoundException);

    prisma.course.findFirst.mockResolvedValueOnce({ courseId: 7, facultyId: 4 });
    prisma.student.findUnique.mockResolvedValue({ studentId: 8, name: 'Mia Santos' });
    prisma.enrollment.findUnique.mockResolvedValue(null);
    prisma.enrollment.create.mockResolvedValue({
      enrollmentId: 105,
      studentId: 8,
      courseId: 7,
      status: 'Active',
    });

    const enrolled = await service.enroll(20, { courseId: 7, studentId: 8 }, 'Faculty');
    expect(enrolled).toMatchObject({ id: 105, studentId: 8, courseId: 7 });
  });

  it('rejects duplicate active enrollments and allows Admin to remove any enrollment', async () => {
    prisma.course.findUnique.mockResolvedValue({ courseId: 5 });
    prisma.student.findUnique.mockResolvedValue({ studentId: 8 });
    prisma.enrollment.findUnique.mockResolvedValueOnce({
      enrollmentId: 77,
      status: 'Active',
    });

    await expect(
      service.enroll(1, { courseId: 5, studentId: 8 }, 'Admin'),
    ).rejects.toThrow(ConflictException);

    prisma.enrollment.findUnique.mockResolvedValueOnce({
      enrollmentId: 77,
      course: { faculty: { userId: 20 } },
      student: { userId: 15 },
    });
    prisma.enrollment.delete.mockResolvedValue({ enrollmentId: 77 });

    await expect(service.removeEnrollment(1, 'Admin', 77)).resolves.toEqual({
      enrollmentId: 77,
    });
  });
});
