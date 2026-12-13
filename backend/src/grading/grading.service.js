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
let GradingService = (() => {
    let _classDecorators = [Injectable()];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    var GradingService = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            GradingService = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        prisma;
        constructor(prisma) {
            this.prisma = prisma;
        }
        async getFacultyId(userId) {
            const faculty = await this.prisma.faculty.findUnique({
                where: { userId },
            });
            if (!faculty) {
                throw new ForbiddenException('Faculty profile not found.');
            }
            return faculty.facultyId;
        }
        async getStudentId(userId) {
            const student = await this.prisma.student.findUnique({
                where: { userId },
            });
            if (!student) {
                throw new ForbiddenException('Student profile not found.');
            }
            return student.studentId;
        }
        async getSubmission(assignmentId, submissionId) {
            const submission = await this.prisma.submission.findFirst({
                where: {
                    submissionId,
                    assignmentId,
                },
                include: {
                    assignment: {
                        include: {
                            course: true,
                        },
                    },
                    student: true,
                    grading: true,
                },
            });
            if (!submission) {
                throw new NotFoundException('Submission not found.');
            }
            return submission;
        }
        async checkFacultyOwnership(userId, assignmentId) {
            const facultyId = await this.getFacultyId(userId);
            const assignment = await this.prisma.assignment.findUnique({
                where: { assignmentId },
                include: {
                    course: true,
                },
            });
            if (!assignment) {
                throw new NotFoundException('Assignment not found.');
            }
            if (assignment.course.facultyId !== facultyId) {
                throw new ForbiddenException('You are not allowed to manage grades for this assignment.');
            }
            return facultyId;
        }
        // Calculate the grade and automatically select
        // the performance level configured for the course.
        async calculateGrade(assignmentId, scores) {
            const assignment = await this.prisma.assignment.findUnique({
                where: { assignmentId },
            });
            if (!assignment) {
                throw new NotFoundException('Assignment not found.');
            }
            // Get the shared performance levels of the course.
            const performanceLevels = await this.prisma.rubricPerformanceLevel.findMany({
                where: {
                    courseId: assignment.courseId,
                },
                orderBy: {
                    minimumPercentage: 'asc',
                },
            });
            if (performanceLevels.length === 0) {
                throw new BadRequestException('No performance levels have been configured for this course.');
            }
            // Get all rubric criteria belonging to this assignment.
            const rubrics = await this.prisma.rubric.findMany({
                where: {
                    category: {
                        assignmentId,
                    },
                },
            });
            if (rubrics.length === 0) {
                throw new BadRequestException('This assignment does not have any rubric criteria.');
            }
            if (scores.length !== rubrics.length) {
                throw new BadRequestException('You must provide a score for every rubric criterion.');
            }
            const rubricIds = scores.map((score) => score.rubricId);
            if (new Set(rubricIds).size !== rubricIds.length) {
                throw new BadRequestException('Duplicate rubric scores are not allowed.');
            }
            let weightedTotal = 0;
            let totalWeight = 0;
            const validatedScores = [];
            for (const score of scores) {
                const rubric = rubrics.find((item) => item.rubricId === score.rubricId);
                if (!rubric) {
                    throw new BadRequestException(`Rubric ${score.rubricId} does not belong to this assignment.`);
                }
                const maxPoints = Number(rubric.maxPoints);
                const pointsAwarded = Number(score.pointsAwarded);
                if (!Number.isFinite(pointsAwarded) ||
                    pointsAwarded < 0 ||
                    pointsAwarded > maxPoints) {
                    throw new BadRequestException(`Points for rubric ${rubric.rubricId} must be between 0 and ${maxPoints}.`);
                }
                // Calculate the percentage for this rubric.
                const percentage = (pointsAwarded / maxPoints) * 100;
                // Automatically find the matching course performance level.
                const performanceLevel = performanceLevels.find((level) => {
                    const minimum = Number(level.minimumPercentage);
                    const maximum = Number(level.maximumPercentage);
                    return percentage >= minimum && percentage <= maximum;
                });
                if (!performanceLevel) {
                    throw new BadRequestException(`No performance level matches ${percentage.toFixed(2)}% for rubric ${rubric.rubricId}. Check the configured performance ranges.`);
                }
                const weight = Number(rubric.weightPercentage);
                weightedTotal += percentage * weight;
                totalWeight += weight;
                validatedScores.push({
                    rubricId: rubric.rubricId,
                    performanceLevelId: performanceLevel.performanceLevelId,
                    pointsAwarded,
                });
            }
            if (totalWeight <= 0) {
                throw new BadRequestException('The total rubric weight must be greater than zero.');
            }
            const finalScore = weightedTotal / totalWeight;
            return {
                score: Number(finalScore.toFixed(2)),
                scores: validatedScores,
            };
        }
        async create(userId, assignmentId, submissionId, dto) {
            const facultyId = await this.checkFacultyOwnership(userId, assignmentId);
            const submission = await this.getSubmission(assignmentId, submissionId);
            if (submission.grading) {
                throw new ConflictException('This submission has already been graded. Use the update endpoint instead.');
            }
            const calculated = await this.calculateGrade(assignmentId, dto.scores);
            await this.prisma.$transaction(async (tx) => {
                const grade = await tx.grading.create({
                    data: {
                        submissionId,
                        facultyId,
                        score: calculated.score,
                        remarks: dto.remarks,
                        feedback: dto.feedback,
                    },
                });
                await tx.rubricScore.createMany({
                    data: calculated.scores.map((item) => ({
                        gradeId: grade.gradeId,
                        rubricId: item.rubricId,
                        performanceLevelId: item.performanceLevelId,
                        pointsAwarded: item.pointsAwarded,
                    })),
                });
                await tx.submission.update({
                    where: { submissionId },
                    data: { status: 'Graded' },
                });
            });
            return this.findGrade(userId, assignmentId, submissionId);
        }
        async update(userId, assignmentId, submissionId, dto) {
            await this.checkFacultyOwnership(userId, assignmentId);
            const submission = await this.getSubmission(assignmentId, submissionId);
            if (!submission.grading) {
                throw new NotFoundException('This submission has not been graded yet.');
            }
            let calculated = null;
            if (dto.scores !== undefined) {
                calculated = await this.calculateGrade(assignmentId, dto.scores);
            }
            await this.prisma.$transaction(async (tx) => {
                await tx.grading.update({
                    where: {
                        gradeId: submission.grading.gradeId,
                    },
                    data: {
                        ...(calculated && { score: calculated.score }),
                        ...(dto.remarks !== undefined && {
                            remarks: dto.remarks,
                        }),
                        ...(dto.feedback !== undefined && {
                            feedback: dto.feedback,
                        }),
                    },
                });
                if (calculated) {
                    await tx.rubricScore.deleteMany({
                        where: {
                            gradeId: submission.grading.gradeId,
                        },
                    });
                    await tx.rubricScore.createMany({
                        data: calculated.scores.map((item) => ({
                            gradeId: submission.grading.gradeId,
                            rubricId: item.rubricId,
                            performanceLevelId: item.performanceLevelId,
                            pointsAwarded: item.pointsAwarded,
                        })),
                    });
                }
            });
            return this.findGrade(userId, assignmentId, submissionId);
        }
        async findGrade(userId, assignmentId, submissionId) {
            const submission = await this.getSubmission(assignmentId, submissionId);
            if (!submission.grading) {
                throw new NotFoundException('Grade not found.');
            }
            const user = await this.prisma.user.findUnique({
                where: { userId },
                select: { role: true },
            });
            if (!user) {
                throw new NotFoundException('User not found.');
            }
            if (user.role === 'Faculty') {
                await this.checkFacultyOwnership(userId, assignmentId);
            }
            else if (user.role === 'Student') {
                const studentId = await this.getStudentId(userId);
                if (submission.studentId !== studentId) {
                    throw new ForbiddenException('You can only view your own grade.');
                }
            }
            else {
                throw new ForbiddenException('You are not allowed to view this grade.');
            }
            return this.prisma.grading.findUnique({
                where: {
                    submissionId,
                },
                include: {
                    faculty: {
                        select: {
                            facultyId: true,
                            name: true,
                        },
                    },
                    submission: {
                        select: {
                            submissionId: true,
                            fileName: true,
                            submittedAt: true,
                            status: true,
                            student: {
                                select: {
                                    studentId: true,
                                    name: true,
                                },
                            },
                            assignment: {
                                select: {
                                    assignmentId: true,
                                    title: true,
                                },
                            },
                        },
                    },
                    rubricScores: {
                        include: {
                            rubric: true,
                            performanceLevel: true,
                        },
                    },
                },
            });
        }
        async findAssignmentGrades(userId, assignmentId) {
            await this.checkFacultyOwnership(userId, assignmentId);
            const grades = await this.prisma.grading.findMany({
                where: {
                    submission: {
                        assignmentId,
                    },
                },
                include: {
                    faculty: {
                        select: {
                            facultyId: true,
                            name: true,
                        },
                    },
                    submission: {
                        include: {
                            student: {
                                select: {
                                    studentId: true,
                                    name: true,
                                },
                            },
                        },
                    },
                    rubricScores: {
                        include: {
                            rubric: true,
                            performanceLevel: true,
                        },
                    },
                },
                orderBy: {
                    gradedAt: 'desc',
                },
            });
            return grades;
        }
        async findMyGrades(userId) {
            const studentId = await this.getStudentId(userId);
            return this.prisma.grading.findMany({
                where: {
                    submission: {
                        studentId,
                    },
                },
                include: {
                    submission: {
                        include: {
                            assignment: {
                                include: {
                                    course: {
                                        select: {
                                            courseId: true,
                                            code: true,
                                            title: true,
                                        },
                                    },
                                },
                            },
                        },
                    },
                    faculty: {
                        select: {
                            facultyId: true,
                            name: true,
                        },
                    },
                    rubricScores: {
                        include: {
                            rubric: true,
                            performanceLevel: true,
                        },
                    },
                },
                orderBy: {
                    gradedAt: 'desc',
                },
            });
        }
    };
    return GradingService = _classThis;
})();
export { GradingService };
