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
let RubricCategoryService = (() => {
    let _classDecorators = [Injectable()];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    var RubricCategoryService = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            RubricCategoryService = _classThis = _classDescriptor.value;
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
        // Find assignment
        async findAssignment(assignmentId) {
            const assignment = await this.prisma.assignment.findUnique({
                where: { assignmentId },
                include: {
                    course: true,
                },
            });
            if (!assignment) {
                throw new NotFoundException('Assignment not found.');
            }
            return assignment;
        }
        // Check Faculty ownership of assignment
        async checkFacultyOwnership(userId, assignmentId) {
            const facultyId = await this.getFacultyId(userId);
            const assignment = await this.findAssignment(assignmentId);
            if (assignment.course.facultyId !== facultyId) {
                throw new ForbiddenException('You are not allowed to manage rubric categories for this assignment.');
            }
            return assignment;
        }
        // Check Student active enrollment
        async checkStudentAccess(userId, assignmentId) {
            const studentId = await this.getStudentId(userId);
            const assignment = await this.findAssignment(assignmentId);
            const enrollment = await this.prisma.enrollment.findFirst({
                where: {
                    studentId,
                    courseId: assignment.courseId,
                    status: 'Active',
                },
            });
            if (!enrollment) {
                throw new ForbiddenException('You must be actively enrolled in this course to view rubric categories.');
            }
            return assignment;
        }
        // Find one category
        async findCategory(id) {
            const category = await this.prisma.rubricCategory.findUnique({
                where: { categoryId: id },
                include: {
                    assignment: {
                        include: {
                            course: true,
                        },
                    },
                },
            });
            if (!category) {
                throw new NotFoundException('Rubric Category not found.');
            }
            return category;
        }
        // FACULTY: Create a rubric category
        async create(userId, assignmentId, dto) {
            await this.checkFacultyOwnership(userId, assignmentId);
            const existing = await this.prisma.rubricCategory.findFirst({
                where: {
                    assignmentId,
                    categoryName: dto.categoryName,
                },
            });
            if (existing) {
                throw new ConflictException('This category name already exists in this assignment.');
            }
            return this.prisma.rubricCategory.create({
                data: {
                    assignmentId,
                    categoryName: dto.categoryName,
                },
            });
        }
        // FACULTY: View categories of own assignment
        async findAllForFaculty(userId, assignmentId) {
            await this.checkFacultyOwnership(userId, assignmentId);
            const assignment = await this.prisma.assignment.findUnique({
                where: { assignmentId },
                select: {
                    assignmentId: true,
                    title: true,
                    course: {
                        select: {
                            courseId: true,
                            code: true,
                            title: true,
                        },
                    },
                    categories: {
                        orderBy: { categoryId: 'asc' },
                    },
                },
            });
            if (!assignment) {
                throw new NotFoundException('Assignment not found.');
            }
            const { categories, ...assignmentDetails } = assignment;
            return {
                assignment: assignmentDetails,
                categories,
            };
        }
        // STUDENT: View categories of actively enrolled course assignment
        async findAllForStudent(userId, assignmentId) {
            await this.checkStudentAccess(userId, assignmentId);
            const assignment = await this.prisma.assignment.findUnique({
                where: { assignmentId },
                select: {
                    assignmentId: true,
                    title: true,
                    course: {
                        select: {
                            courseId: true,
                            code: true,
                            title: true,
                        },
                    },
                    categories: {
                        orderBy: { categoryId: 'asc' },
                    },
                },
            });
            if (!assignment) {
                throw new NotFoundException('Assignment not found.');
            }
            const { categories, ...assignmentDetails } = assignment;
            return {
                assignment: assignmentDetails,
                categories,
            };
        }
        // FACULTY: View one category
        async findOneForFaculty(userId, assignmentId, id) {
            const category = await this.findCategory(id);
            if (category.assignmentId !== assignmentId) {
                throw new NotFoundException('Rubric Category not found in this assignment.');
            }
            const facultyId = await this.getFacultyId(userId);
            if (category.assignment.course.facultyId !== facultyId) {
                throw new ForbiddenException('You are not allowed to access this rubric category.');
            }
            return category;
        }
        // STUDENT: View one category
        async findOneForStudent(userId, assignmentId, id) {
            const category = await this.findCategory(id);
            if (category.assignmentId !== assignmentId) {
                throw new NotFoundException('Rubric Category not found in this assignment.');
            }
            await this.checkStudentAccess(userId, assignmentId);
            return category;
        }
        // FACULTY: Update category
        async update(userId, assignmentId, id, dto) {
            const category = await this.findOneForFaculty(userId, assignmentId, id);
            if (dto.categoryName &&
                dto.categoryName !== category.categoryName) {
                const existing = await this.prisma.rubricCategory.findFirst({
                    where: {
                        assignmentId,
                        categoryName: dto.categoryName,
                    },
                });
                if (existing) {
                    throw new ConflictException('This category name already exists in this assignment.');
                }
            }
            return this.prisma.rubricCategory.update({
                where: { categoryId: id },
                data: dto,
            });
        }
        // FACULTY: Delete category
        async remove(userId, assignmentId, id) {
            const category = await this.findOneForFaculty(userId, assignmentId, id);
            const rubricCount = await this.prisma.rubric.count({
                where: { categoryId: id },
            });
            if (rubricCount > 0) {
                throw new BadRequestException('Cannot delete this category because it already contains rubric criteria.');
            }
            return this.prisma.rubricCategory.delete({
                where: { categoryId: id },
            });
        }
    };
    return RubricCategoryService = _classThis;
})();
export { RubricCategoryService };
