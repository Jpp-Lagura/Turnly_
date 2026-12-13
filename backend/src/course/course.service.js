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
import { Injectable, NotFoundException, ConflictException, BadRequestException, } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
let CourseService = (() => {
    let _classDecorators = [Injectable()];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    var CourseService = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            CourseService = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        prisma;
        constructor(prisma) {
            this.prisma = prisma;
        }
        // Faculty: Create a course with an automatically generated code
        async create(userId, dto) {
            const faculty = await this.prisma.faculty.findUnique({
                where: { userId },
            });
            if (!faculty) {
                throw new NotFoundException('Faculty profile not found.');
            }
            let code;
            let existingCourse;
            do {
                code = `CRS-${randomBytes(4).toString('hex').toUpperCase()}`;
                existingCourse = await this.prisma.course.findUnique({
                    where: { code },
                });
            } while (existingCourse);
            try {
                return await this.prisma.course.create({
                    data: {
                        facultyId: faculty.facultyId,
                        code,
                        title: dto.title,
                        description: dto.description,
                    },
                });
            }
            catch (error) {
                if (error instanceof Error &&
                    'code' in error &&
                    error.code === 'P2002') {
                    throw new ConflictException('Generated course code already exists. Please try again.');
                }
                throw error;
            }
        }
        // Faculty: View own courses
        async findAll(userId) {
            const faculty = await this.prisma.faculty.findUnique({
                where: { userId },
            });
            if (!faculty) {
                throw new NotFoundException('Faculty profile not found.');
            }
            return this.prisma.course.findMany({
                where: {
                    facultyId: faculty.facultyId,
                },
                orderBy: {
                    createdAt: 'desc',
                },
            });
        }
        // Faculty: View one of their own courses
        async findOne(userId, courseId) {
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
            return course;
        }
        // Faculty: View one course with all its assignments
        // Faculty: View one course with all its assignments and assignment files
        async findOneWithAssignments(userId, courseId) {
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
                include: {
                    assignments: {
                        orderBy: {
                            createdAt: 'desc',
                        },
                        include: {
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
                        },
                    },
                },
            });
            if (!course) {
                throw new NotFoundException('Course not found.');
            }
            return course;
        }
        // Faculty: Update course title and description only
        async update(userId, courseId, dto) {
            if (Object.keys(dto).length === 0) {
                throw new BadRequestException('Please provide a course title or description to update.');
            }
            // Verify that this course belongs to the logged-in Faculty
            await this.findOne(userId, courseId);
            return this.prisma.course.update({
                where: { courseId },
                data: {
                    ...(dto.title !== undefined && {
                        title: dto.title,
                    }),
                    ...(dto.description !== undefined && {
                        description: dto.description,
                    }),
                },
            });
        }
        // Faculty: Delete their own course
        async remove(userId, courseId) {
            const course = await this.findOne(userId, courseId);
            const relatedRecords = await this.prisma.course.findUnique({
                where: { courseId },
                include: {
                    _count: {
                        select: {
                            enrollments: true,
                            courseOutcomes: true,
                            assignments: true,
                        },
                    },
                },
            });
            if (relatedRecords &&
                (relatedRecords._count.enrollments > 0 ||
                    relatedRecords._count.courseOutcomes > 0 ||
                    relatedRecords._count.assignments > 0)) {
                throw new BadRequestException('Cannot delete a course that has enrollments, course outcomes, or assignments.');
            }
            return this.prisma.course.delete({
                where: { courseId: course.courseId },
            });
        }
    };
    return CourseService = _classThis;
})();
export { CourseService };
