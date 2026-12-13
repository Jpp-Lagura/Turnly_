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
let AssignmentService = (() => {
    let _classDecorators = [Injectable()];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    var AssignmentService = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            AssignmentService = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        prisma;
        constructor(prisma) {
            this.prisma = prisma;
        }
        // Faculty: Create assignment for their own course
        async create(userId, dto) {
            const faculty = await this.prisma.faculty.findUnique({
                where: { userId },
            });
            if (!faculty) {
                throw new NotFoundException('Faculty profile not found.');
            }
            const course = await this.prisma.course.findUnique({
                where: { courseId: dto.courseId },
            });
            if (!course) {
                throw new NotFoundException('Course not found.');
            }
            if (course.facultyId !== faculty.facultyId) {
                throw new ForbiddenException('You can only create assignments for your own courses.');
            }
            const assignment = await this.prisma.assignment.create({
                data: {
                    courseId: dto.courseId,
                    title: dto.title,
                    description: dto.description,
                    dueDate: new Date(dto.dueDate),
                    courseWeightPercentage: dto.courseWeightPercentage ?? 100,
                    maxPoints: dto.maxPoints,
                    status: dto.status ?? 'published',
                    rubric: dto.rubric,
                    instructions: dto.instructions,
                    attachments: dto.attachments,
                },
                include: {
                    course: true,
                },
            });
            return this.present(assignment);
        }
        // View all assignments
        async findAll(userId, role) {
            const where = role === 'Faculty'
                ? { course: { faculty: { userId } } }
                : role === 'Student'
                    ? {
                        status: 'published',
                        course: { enrollments: { some: { student: { userId }, status: 'Active' } } },
                    }
                    : {};
            const assignments = await this.prisma.assignment.findMany({
                where,
                include: { course: true },
                orderBy: { createdAt: 'desc' },
            });
            return assignments.map((assignment) => this.present(assignment));
        }
        // View one assignment
        async findOne(userId, role, assignmentId) {
            const where = role === 'Faculty'
                ? { assignmentId, course: { faculty: { userId } } }
                : role === 'Student'
                    ? {
                        assignmentId,
                        status: 'published',
                        course: { enrollments: { some: { student: { userId }, status: 'Active' } } },
                    }
                    : { assignmentId };
            const assignment = await this.prisma.assignment.findFirst({
                where,
                include: { course: true },
            });
            if (!assignment)
                throw new NotFoundException('Assignment not found.');
            return this.present(assignment);
        }
        // Faculty: Update assignment belonging to their own course
        async update(userId, assignmentId, dto) {
            if (Object.keys(dto).length === 0) {
                throw new BadRequestException('At least one field must be provided.');
            }
            const faculty = await this.prisma.faculty.findUnique({
                where: { userId },
            });
            if (!faculty) {
                throw new NotFoundException('Faculty profile not found.');
            }
            const assignment = await this.prisma.assignment.findUnique({
                where: { assignmentId },
            });
            if (!assignment) {
                throw new NotFoundException('Assignment not found.');
            }
            if (dto.courseId !== undefined) {
                throw new ForbiddenException('Changing the course of an existing assignment is not allowed.');
            }
            const course = await this.prisma.course.findUnique({
                where: { courseId: assignment.courseId },
            });
            if (!course || course.facultyId !== faculty.facultyId) {
                throw new ForbiddenException('You can only update assignments for your own courses.');
            }
            const updated = await this.prisma.assignment.update({
                where: { assignmentId },
                data: {
                    title: dto.title,
                    description: dto.description,
                    dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
                    courseWeightPercentage: dto.courseWeightPercentage,
                    maxPoints: dto.maxPoints,
                    status: dto.status,
                    rubric: dto.rubric,
                },
                include: {
                    course: true,
                },
            });
            return this.present(updated);
        }
        // Faculty: Delete assignment belonging to their own course
        async remove(userId, assignmentId) {
            const faculty = await this.prisma.faculty.findUnique({
                where: { userId },
            });
            if (!faculty) {
                throw new NotFoundException('Faculty profile not found.');
            }
            const assignment = await this.prisma.assignment.findUnique({
                where: { assignmentId },
            });
            if (!assignment) {
                throw new NotFoundException('Assignment not found.');
            }
            const course = await this.prisma.course.findUnique({
                where: { courseId: assignment.courseId },
            });
            if (!course || course.facultyId !== faculty.facultyId) {
                throw new ForbiddenException('You can only delete assignments for your own courses.');
            }
            return this.prisma.assignment.delete({
                where: { assignmentId },
            });
        }
        present(assignment) {
            return {
                ...assignment,
                id: assignment.assignmentId,
                maxPoints: Number(assignment.maxPoints ?? 100),
            };
        }
    };
    return AssignmentService = _classThis;
})();
export { AssignmentService };
