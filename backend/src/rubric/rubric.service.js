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
import { Injectable, NotFoundException, ForbiddenException, BadRequestException, } from '@nestjs/common';
let RubricService = (() => {
    let _classDecorators = [Injectable()];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    var RubricService = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            RubricService = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        prisma;
        constructor(prisma) {
            this.prisma = prisma;
        }
        // Get Faculty profile ID using the logged-in User ID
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
        // Get Student profile ID using the logged-in User ID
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
        // Find a category and its assignment/course
        async findCategory(categoryId) {
            const category = await this.prisma.rubricCategory.findUnique({
                where: { categoryId },
                include: {
                    assignment: {
                        include: {
                            course: true,
                        },
                    },
                },
            });
            if (!category) {
                throw new NotFoundException('Rubric category not found.');
            }
            return category;
        }
        // Verify that the category belongs to the URL assignment
        async checkAssignmentCategory(assignmentId, categoryId) {
            const category = await this.findCategory(categoryId);
            if (category.assignmentId !== assignmentId) {
                throw new NotFoundException('Rubric category does not belong to this assignment.');
            }
            return category;
        }
        // Verify Faculty owns the assignment's course
        async checkFacultyOwnership(userId, assignmentId, categoryId) {
            const category = await this.checkAssignmentCategory(assignmentId, categoryId);
            const facultyId = await this.getFacultyId(userId);
            if (category.assignment.course.facultyId !== facultyId) {
                throw new ForbiddenException('You are not allowed to manage rubrics for this assignment.');
            }
            return category;
        }
        // Verify Student is actively enrolled in the assignment's course
        async checkStudentAccess(userId, assignmentId, categoryId) {
            const category = await this.checkAssignmentCategory(assignmentId, categoryId);
            const studentId = await this.getStudentId(userId);
            const enrollment = await this.prisma.enrollment.findFirst({
                where: {
                    studentId,
                    courseId: category.assignment.courseId,
                    status: 'Active',
                },
            });
            if (!enrollment) {
                throw new ForbiddenException('You are not enrolled in this course.');
            }
            return category;
        }
        // Find a rubric and its category/assignment/course
        async findRubric(id) {
            const rubric = await this.prisma.rubric.findUnique({
                where: { rubricId: id },
                include: {
                    category: {
                        include: {
                            assignment: {
                                include: {
                                    course: true,
                                },
                            },
                        },
                    },
                    courseOutcome: true,
                },
            });
            if (!rubric) {
                throw new NotFoundException('Rubric not found.');
            }
            return rubric;
        }
        // Verify the rubric belongs to the supplied category and assignment
        async checkRubricPath(assignmentId, categoryId, id) {
            const rubric = await this.findRubric(id);
            if (rubric.categoryId !== categoryId ||
                rubric.category.assignmentId !== assignmentId) {
                throw new NotFoundException('Rubric does not belong to this assignment and category.');
            }
            return rubric;
        }
        // Verify Course Outcome belongs to the assignment's course
        async checkCourseOutcome(courseOutcomeId, courseId) {
            const outcome = await this.prisma.courseOutcome.findUnique({
                where: { courseOutcomeId },
            });
            if (!outcome) {
                throw new NotFoundException('Course outcome not found.');
            }
            if (outcome.courseId !== courseId) {
                throw new BadRequestException('Course outcome must belong to the same course as the assignment.');
            }
            return outcome;
        }
        // CREATE RUBRIC
        async create(userId, assignmentId, categoryId, dto) {
            const category = await this.checkFacultyOwnership(userId, assignmentId, categoryId);
            await this.checkCourseOutcome(dto.courseOutcomeId, category.assignment.courseId);
            return this.prisma.rubric.create({
                data: {
                    categoryId,
                    courseOutcomeId: dto.courseOutcomeId,
                    criterionName: dto.criterionName,
                    description: dto.description,
                    maxPoints: dto.maxPoints,
                    weightPercentage: dto.weightPercentage,
                },
                include: {
                    courseOutcome: true,
                },
            });
        }
        // GET ALL RUBRICS - FACULTY
        async findAllForFaculty(userId, assignmentId, categoryId) {
            const category = await this.checkFacultyOwnership(userId, assignmentId, categoryId);
            const rubrics = await this.prisma.rubric.findMany({
                where: { categoryId },
                include: {
                    courseOutcome: true,
                },
                orderBy: { rubricId: 'asc' },
            });
            return {
                assignment: {
                    assignmentId: category.assignment.assignmentId,
                    title: category.assignment.title,
                },
                category: {
                    categoryId: category.categoryId,
                    categoryName: category.categoryName,
                },
                course: {
                    courseId: category.assignment.course.courseId,
                    code: category.assignment.course.code,
                    title: category.assignment.course.title,
                },
                rubrics,
            };
        }
        // GET ALL RUBRICS - STUDENT
        async findAllForStudent(userId, assignmentId, categoryId) {
            const category = await this.checkStudentAccess(userId, assignmentId, categoryId);
            const rubrics = await this.prisma.rubric.findMany({
                where: { categoryId },
                include: {
                    courseOutcome: true,
                },
                orderBy: { rubricId: 'asc' },
            });
            return {
                assignment: {
                    assignmentId: category.assignment.assignmentId,
                    title: category.assignment.title,
                },
                category: {
                    categoryId: category.categoryId,
                    categoryName: category.categoryName,
                },
                rubrics,
            };
        }
        // GET ONE RUBRIC - FACULTY
        async findOneForFaculty(userId, assignmentId, categoryId, id) {
            await this.checkFacultyOwnership(userId, assignmentId, categoryId);
            return this.checkRubricPath(assignmentId, categoryId, id);
        }
        // GET ONE RUBRIC - STUDENT
        async findOneForStudent(userId, assignmentId, categoryId, id) {
            await this.checkStudentAccess(userId, assignmentId, categoryId);
            return this.checkRubricPath(assignmentId, categoryId, id);
        }
        // UPDATE RUBRIC
        async update(userId, assignmentId, categoryId, id, dto) {
            const category = await this.checkFacultyOwnership(userId, assignmentId, categoryId);
            await this.checkRubricPath(assignmentId, categoryId, id);
            if (dto.courseOutcomeId !== undefined) {
                await this.checkCourseOutcome(dto.courseOutcomeId, category.assignment.courseId);
            }
            return this.prisma.rubric.update({
                where: { rubricId: id },
                data: {
                    ...(dto.courseOutcomeId !== undefined && {
                        courseOutcomeId: dto.courseOutcomeId,
                    }),
                    ...(dto.criterionName !== undefined && {
                        criterionName: dto.criterionName,
                    }),
                    ...(dto.description !== undefined && {
                        description: dto.description,
                    }),
                    ...(dto.maxPoints !== undefined && {
                        maxPoints: dto.maxPoints,
                    }),
                    ...(dto.weightPercentage !== undefined && {
                        weightPercentage: dto.weightPercentage,
                    }),
                },
                include: {
                    courseOutcome: true,
                },
            });
        }
        // DELETE RUBRIC
        async remove(userId, assignmentId, categoryId, id) {
            await this.checkFacultyOwnership(userId, assignmentId, categoryId);
            await this.checkRubricPath(assignmentId, categoryId, id);
            // Check if the rubric is already used in grading records
            const rubricScoreCount = await this.prisma.rubricScore.count({
                where: { rubricId: id },
            });
            if (rubricScoreCount > 0) {
                throw new BadRequestException('Cannot delete this rubric because it is already used in grading records.');
            }
            await this.prisma.rubric.delete({
                where: { rubricId: id },
            });
            return {
                message: 'Rubric deleted successfully.',
            };
        }
    };
    return RubricService = _classThis;
})();
export { RubricService };
