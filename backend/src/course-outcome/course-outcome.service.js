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
import { Injectable, NotFoundException, ForbiddenException, ConflictException, BadRequestException, } from '@nestjs/common';
let CourseOutcomeService = (() => {
    let _classDecorators = [Injectable()];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    var CourseOutcomeService = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            CourseOutcomeService = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        prisma;
        constructor(prisma) {
            this.prisma = prisma;
        }
        // Get Faculty ID using authenticated User ID
        async getFacultyId(userId) {
            const faculty = await this.prisma.faculty.findUnique({
                where: { userId },
                select: { facultyId: true },
            });
            if (!faculty) {
                throw new NotFoundException('Faculty profile not found.');
            }
            return faculty.facultyId;
        }
        // Get Student ID using authenticated User ID
        async getStudentId(userId) {
            const student = await this.prisma.student.findUnique({
                where: { userId },
                select: { studentId: true },
            });
            if (!student) {
                throw new NotFoundException('Student profile not found.');
            }
            return student.studentId;
        }
        // Check Faculty ownership of course
        async checkFacultyCourseOwnership(facultyId, courseId) {
            const course = await this.prisma.course.findUnique({
                where: { courseId },
            });
            if (!course) {
                throw new NotFoundException('Course not found.');
            }
            if (course.facultyId !== facultyId) {
                throw new ForbiddenException('You are not allowed to manage this course.');
            }
            return course;
        }
        // Check Student active enrollment
        async checkStudentEnrollment(studentId, courseId) {
            const course = await this.prisma.course.findUnique({
                where: { courseId },
            });
            if (!course) {
                throw new NotFoundException('Course not found.');
            }
            const enrollment = await this.prisma.enrollment.findFirst({
                where: {
                    studentId,
                    courseId,
                    status: 'Active',
                },
            });
            if (!enrollment) {
                throw new ForbiddenException('You must be actively enrolled in this course to view its Course Outcomes.');
            }
            return enrollment;
        }
        // Find one outcome with Course and Faculty information
        async findOutcome(id) {
            const outcome = await this.prisma.courseOutcome.findUnique({
                where: { courseOutcomeId: id },
                include: {
                    course: {
                        include: {
                            faculty: {
                                select: {
                                    facultyId: true,
                                    name: true,
                                },
                            },
                        },
                    },
                },
            });
            if (!outcome) {
                throw new NotFoundException('Course Outcome not found.');
            }
            return outcome;
        }
        // FACULTY: Create Course Outcome
        async create(userId, dto) {
            const facultyId = await this.getFacultyId(userId);
            await this.checkFacultyCourseOwnership(facultyId, dto.courseId);
            const existing = await this.prisma.courseOutcome.findUnique({
                where: {
                    courseId_coCode: {
                        courseId: dto.courseId,
                        coCode: dto.coCode,
                    },
                },
            });
            if (existing) {
                throw new ConflictException('This Course Outcome code already exists in this course.');
            }
            return this.prisma.courseOutcome.create({
                data: {
                    courseId: dto.courseId,
                    coCode: dto.coCode,
                    description: dto.description,
                    requiredAttainmentPercentage: dto.requiredAttainmentPercentage,
                },
            });
        }
        // FACULTY: View all outcomes of own course
        async findAllForFaculty(userId, courseId) {
            const facultyId = await this.getFacultyId(userId);
            await this.checkFacultyCourseOwnership(facultyId, courseId);
            const course = await this.prisma.course.findUnique({
                where: { courseId },
                include: {
                    faculty: {
                        select: {
                            facultyId: true,
                            name: true,
                        },
                    },
                    courseOutcomes: {
                        orderBy: { coCode: 'asc' },
                    },
                },
            });
            if (!course) {
                throw new NotFoundException('Course not found.');
            }
            const { courseOutcomes, ...courseDetails } = course;
            return {
                course: courseDetails,
                courseOutcomes,
            };
        }
        // STUDENT: View outcomes of actively enrolled course
        async findAllForStudent(userId, courseId) {
            const studentId = await this.getStudentId(userId);
            await this.checkStudentEnrollment(studentId, courseId);
            const course = await this.prisma.course.findUnique({
                where: { courseId },
                include: {
                    faculty: {
                        select: {
                            facultyId: true,
                            name: true,
                        },
                    },
                    courseOutcomes: {
                        orderBy: { coCode: 'asc' },
                    },
                },
            });
            if (!course) {
                throw new NotFoundException('Course not found.');
            }
            const { courseOutcomes, ...courseDetails } = course;
            return {
                course: courseDetails,
                courseOutcomes,
            };
        }
        // FACULTY: View one outcome
        async findOneForFaculty(userId, id) {
            const facultyId = await this.getFacultyId(userId);
            const outcome = await this.findOutcome(id);
            if (outcome.course.facultyId !== facultyId) {
                throw new ForbiddenException('You are not allowed to access this Course Outcome.');
            }
            return outcome;
        }
        // STUDENT: View one outcome
        async findOneForStudent(userId, id) {
            const studentId = await this.getStudentId(userId);
            const outcome = await this.findOutcome(id);
            await this.checkStudentEnrollment(studentId, outcome.courseId);
            return outcome;
        }
        // FACULTY: Update Course Outcome
        async update(userId, id, dto) {
            const outcome = await this.findOneForFaculty(userId, id);
            if (dto.coCode && dto.coCode !== outcome.coCode) {
                const existing = await this.prisma.courseOutcome.findUnique({
                    where: {
                        courseId_coCode: {
                            courseId: outcome.courseId,
                            coCode: dto.coCode,
                        },
                    },
                });
                if (existing) {
                    throw new ConflictException('This Course Outcome code already exists in this course.');
                }
            }
            return this.prisma.courseOutcome.update({
                where: { courseOutcomeId: id },
                data: dto,
                include: {
                    course: {
                        include: {
                            faculty: {
                                select: {
                                    facultyId: true,
                                    name: true,
                                },
                            },
                        },
                    },
                },
            });
        }
        // FACULTY: Delete Course Outcome
        async remove(userId, id) {
            await this.findOneForFaculty(userId, id);
            const rubricCount = await this.prisma.rubric.count({
                where: { courseOutcomeId: id },
            });
            if (rubricCount > 0) {
                throw new BadRequestException('Cannot delete this Course Outcome because it is being used by rubrics.');
            }
            return this.prisma.courseOutcome.delete({
                where: { courseOutcomeId: id },
            });
        }
    };
    return CourseOutcomeService = _classThis;
})();
export { CourseOutcomeService };
