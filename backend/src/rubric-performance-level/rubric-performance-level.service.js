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
import { Injectable, NotFoundException, ForbiddenException, BadRequestException, ConflictException, } from '@nestjs/common';
let RubricPerformanceLevelService = (() => {
    let _classDecorators = [Injectable()];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    var RubricPerformanceLevelService = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            RubricPerformanceLevelService = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        prisma;
        constructor(prisma) {
            this.prisma = prisma;
        }
        // Check whether the user can access the course.
        async checkCourseAccess(courseId, userId, role) {
            const course = await this.prisma.course.findUnique({
                where: { courseId },
            });
            if (!course) {
                throw new NotFoundException('Course not found.');
            }
            // Faculty can access only their own courses.
            if (role === 'Faculty') {
                const faculty = await this.prisma.faculty.findUnique({
                    where: { userId },
                });
                if (!faculty || faculty.facultyId !== course.facultyId) {
                    throw new ForbiddenException('You are not allowed to manage this course.');
                }
                return course;
            }
            // Students can access only courses where they are actively enrolled.
            if (role === 'Student') {
                const student = await this.prisma.student.findUnique({
                    where: { userId },
                });
                if (!student) {
                    throw new ForbiddenException('Student profile not found.');
                }
                const enrollment = await this.prisma.enrollment.findFirst({
                    where: {
                        courseId,
                        studentId: student.studentId,
                        status: 'Active',
                    },
                });
                if (!enrollment) {
                    throw new ForbiddenException('You are not actively enrolled in this course.');
                }
                return course;
            }
            throw new ForbiddenException('You are not allowed to access this resource.');
        }
        // Validate percentage range and prevent overlapping ranges.
        async validatePercentageRange(courseId, minimumPercentage, maximumPercentage, excludeId) {
            if (!Number.isFinite(minimumPercentage) ||
                !Number.isFinite(maximumPercentage) ||
                minimumPercentage < 0 ||
                maximumPercentage > 100) {
                throw new BadRequestException('Percentages must be between 0 and 100.');
            }
            if (minimumPercentage > maximumPercentage) {
                throw new BadRequestException('Minimum percentage cannot be greater than maximum percentage.');
            }
            const existingLevels = await this.prisma.rubricPerformanceLevel.findMany({
                where: {
                    courseId,
                    ...(excludeId
                        ? {
                            performanceLevelId: {
                                not: excludeId,
                            },
                        }
                        : {}),
                },
            });
            const hasOverlap = existingLevels.some((level) => {
                const existingMinimum = Number(level.minimumPercentage);
                const existingMaximum = Number(level.maximumPercentage);
                return (minimumPercentage <= existingMaximum &&
                    maximumPercentage >= existingMinimum);
            });
            if (hasOverlap) {
                throw new ConflictException('This percentage range overlaps with an existing performance level.');
            }
        }
        // Create the four default performance levels.
        async createDefaults(courseId, userId) {
            await this.checkCourseAccess(courseId, userId, 'Faculty');
            const existingCount = await this.prisma.rubricPerformanceLevel.count({
                where: { courseId },
            });
            if (existingCount > 0) {
                throw new ConflictException('Performance levels already exist for this course.');
            }
            const defaults = [
                {
                    levelName: 'Needs Improvement',
                    minimumPercentage: 0,
                    maximumPercentage: 59.99,
                    description: 'The student needs significant improvement.',
                },
                {
                    levelName: 'Developing',
                    minimumPercentage: 60,
                    maximumPercentage: 69.99,
                    description: 'The student demonstrates developing performance.',
                },
                {
                    levelName: 'Proficient',
                    minimumPercentage: 70,
                    maximumPercentage: 89.99,
                    description: 'The student demonstrates good understanding.',
                },
                {
                    levelName: 'Excellent',
                    minimumPercentage: 90,
                    maximumPercentage: 100,
                    description: 'The student demonstrates excellent performance.',
                },
            ];
            return this.prisma.rubricPerformanceLevel.createMany({
                data: defaults.map((level) => ({
                    ...level,
                    courseId,
                })),
            });
        }
        // Create one custom performance level.
        async create(courseId, dto, userId) {
            await this.checkCourseAccess(courseId, userId, 'Faculty');
            await this.validatePercentageRange(courseId, dto.minimumPercentage, dto.maximumPercentage);
            const existing = await this.prisma.rubricPerformanceLevel.findFirst({
                where: {
                    courseId,
                    levelName: dto.levelName,
                },
            });
            if (existing) {
                throw new ConflictException('A performance level with this name already exists in this course.');
            }
            return this.prisma.rubricPerformanceLevel.create({
                data: {
                    courseId,
                    levelName: dto.levelName,
                    minimumPercentage: dto.minimumPercentage,
                    maximumPercentage: dto.maximumPercentage,
                    description: dto.description,
                },
            });
        }
        // View all performance levels in a course.
        async findAll(courseId, userId, role) {
            await this.checkCourseAccess(courseId, userId, role);
            const levels = await this.prisma.rubricPerformanceLevel.findMany({
                where: { courseId },
                orderBy: {
                    minimumPercentage: 'asc',
                },
            });
            return {
                courseId,
                performanceLevels: levels,
            };
        }
        // View one performance level.
        async findOne(courseId, levelId, userId, role) {
            await this.checkCourseAccess(courseId, userId, role);
            const level = await this.prisma.rubricPerformanceLevel.findFirst({
                where: {
                    performanceLevelId: levelId,
                    courseId,
                },
            });
            if (!level) {
                throw new NotFoundException('Performance level not found.');
            }
            return level;
        }
        // Update a performance level.
        async update(courseId, levelId, dto, userId) {
            await this.checkCourseAccess(courseId, userId, 'Faculty');
            const existing = await this.prisma.rubricPerformanceLevel.findFirst({
                where: {
                    performanceLevelId: levelId,
                    courseId,
                },
            });
            if (!existing) {
                throw new NotFoundException('Performance level not found.');
            }
            const minimum = dto.minimumPercentage ??
                Number(existing.minimumPercentage);
            const maximum = dto.maximumPercentage ??
                Number(existing.maximumPercentage);
            await this.validatePercentageRange(courseId, minimum, maximum, levelId);
            if (dto.levelName) {
                const duplicate = await this.prisma.rubricPerformanceLevel.findFirst({
                    where: {
                        courseId,
                        levelName: dto.levelName,
                        performanceLevelId: {
                            not: levelId,
                        },
                    },
                });
                if (duplicate) {
                    throw new ConflictException('A performance level with this name already exists in this course.');
                }
            }
            return this.prisma.rubricPerformanceLevel.update({
                where: {
                    performanceLevelId: levelId,
                },
                data: {
                    ...dto,
                },
            });
        }
        // Delete a performance level if it has not been used in grading.
        async remove(courseId, levelId, userId) {
            await this.checkCourseAccess(courseId, userId, 'Faculty');
            const level = await this.prisma.rubricPerformanceLevel.findFirst({
                where: {
                    performanceLevelId: levelId,
                    courseId,
                },
            });
            if (!level) {
                throw new NotFoundException('Performance level not found.');
            }
            const used = await this.prisma.rubricScore.count({
                where: {
                    performanceLevelId: levelId,
                },
            });
            if (used > 0) {
                throw new BadRequestException('This performance level cannot be deleted because it is already used in grading records.');
            }
            return this.prisma.rubricPerformanceLevel.delete({
                where: {
                    performanceLevelId: levelId,
                },
            });
        }
    };
    return RubricPerformanceLevelService = _classThis;
})();
export { RubricPerformanceLevelService };
