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
import { unlink } from 'node:fs/promises';
let SubmissionService = (() => {
    let _classDecorators = [Injectable()];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    var SubmissionService = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            SubmissionService = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        prisma;
        constructor(prisma) {
            this.prisma = prisma;
        }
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
        async checkStudentEnrollment(studentId, courseId) {
            const enrollment = await this.prisma.enrollment.findFirst({
                where: {
                    studentId,
                    courseId,
                    status: 'Active',
                },
            });
            if (!enrollment) {
                throw new ForbiddenException('You are not actively enrolled in this course.');
            }
        }
        async checkFacultyOwnership(userId, assignmentId) {
            const assignment = await this.findAssignment(assignmentId);
            const facultyId = await this.getFacultyId(userId);
            if (assignment.course.facultyId !== facultyId) {
                throw new ForbiddenException('You are not allowed to manage submissions for this assignment.');
            }
            return assignment;
        }
        // STUDENT: Upload a new submission or replace an existing one
        async submit(userId, assignmentId, file) {
            if (!file) {
                throw new BadRequestException('Please upload a submission file.');
            }
            const assignment = await this.findAssignment(assignmentId);
            const studentId = await this.getStudentId(userId);
            await this.checkStudentEnrollment(studentId, assignment.courseId);
            const existingSubmission = await this.prisma.submission.findFirst({
                where: {
                    assignmentId,
                    studentId,
                },
            });
            // A graded submission cannot be replaced
            if (existingSubmission?.status === 'Graded') {
                try {
                    await unlink(file.path);
                }
                catch {
                    // Ignore cleanup errors
                }
                throw new BadRequestException('This submission has already been graded. You cannot replace it.');
            }
            const submittedAt = new Date();
            const status = submittedAt > assignment.dueDate ? 'Late' : 'Submitted';
            let submission;
            if (existingSubmission) {
                submission = await this.prisma.submission.update({
                    where: {
                        submissionId: existingSubmission.submissionId,
                    },
                    data: {
                        fileName: file.originalname,
                        filePath: file.path,
                        submittedAt,
                        status,
                    },
                });
                // Remove the previous uploaded file after successful replacement
                if (existingSubmission.filePath) {
                    try {
                        await unlink(existingSubmission.filePath);
                    }
                    catch {
                        // Ignore cleanup errors
                    }
                }
            }
            else {
                submission = await this.prisma.submission.create({
                    data: {
                        assignmentId,
                        studentId,
                        fileName: file.originalname,
                        filePath: file.path,
                        submittedAt,
                        status,
                    },
                });
            }
            return {
                message: existingSubmission
                    ? 'Submission replaced successfully.'
                    : 'Assignment submitted successfully.',
                submission: {
                    submissionId: submission.submissionId,
                    assignmentId: submission.assignmentId,
                    studentId: submission.studentId,
                    fileName: submission.fileName,
                    submittedAt: submission.submittedAt,
                    status: submission.status,
                },
            };
        }
        // STUDENT: View their own submission
        async findMySubmission(userId, assignmentId) {
            await this.findAssignment(assignmentId);
            const studentId = await this.getStudentId(userId);
            const submission = await this.prisma.submission.findFirst({
                where: {
                    assignmentId,
                    studentId,
                },
                select: {
                    submissionId: true,
                    assignmentId: true,
                    studentId: true,
                    fileName: true,
                    submittedAt: true,
                    status: true,
                },
            });
            if (!submission) {
                throw new NotFoundException('You have not submitted this assignment yet.');
            }
            return submission;
        }
        // FACULTY: View all submissions for their assignment
        async findAllForFaculty(userId, assignmentId) {
            const assignment = await this.checkFacultyOwnership(userId, assignmentId);
            const submissions = await this.prisma.submission.findMany({
                where: { assignmentId },
                select: {
                    submissionId: true,
                    assignmentId: true,
                    studentId: true,
                    fileName: true,
                    submittedAt: true,
                    status: true,
                    student: {
                        select: {
                            studentId: true,
                            name: true,
                        },
                    },
                },
                orderBy: {
                    submittedAt: 'desc',
                },
            });
            return {
                assignment: {
                    assignmentId: assignment.assignmentId,
                    title: assignment.title,
                    dueDate: assignment.dueDate,
                },
                totalSubmissions: submissions.length,
                submissions,
            };
        }
        // FACULTY OR STUDENT: View one submission
        async findOne(userId, role, assignmentId, submissionId) {
            await this.findAssignment(assignmentId);
            const submission = await this.prisma.submission.findFirst({
                where: {
                    submissionId,
                    assignmentId,
                },
                select: {
                    submissionId: true,
                    assignmentId: true,
                    studentId: true,
                    fileName: true,
                    submittedAt: true,
                    status: true,
                    student: {
                        select: {
                            studentId: true,
                            name: true,
                        },
                    },
                },
            });
            if (!submission) {
                throw new NotFoundException('Submission not found.');
            }
            if (role === 'Faculty') {
                await this.checkFacultyOwnership(userId, assignmentId);
            }
            else {
                const studentId = await this.getStudentId(userId);
                if (submission.studentId !== studentId) {
                    throw new ForbiddenException('You are not allowed to view another student submission.');
                }
            }
            return submission;
        }
        // FACULTY OR STUDENT: Download a submission file
        async getSubmissionForDownload(userId, role, assignmentId, submissionId) {
            await this.findAssignment(assignmentId);
            const submission = await this.prisma.submission.findFirst({
                where: {
                    submissionId,
                    assignmentId,
                },
            });
            if (!submission) {
                throw new NotFoundException('Submission not found.');
            }
            if (role === 'Faculty') {
                await this.checkFacultyOwnership(userId, assignmentId);
            }
            else {
                const studentId = await this.getStudentId(userId);
                if (submission.studentId !== studentId) {
                    throw new ForbiddenException('You are not allowed to download another student submission.');
                }
            }
            return submission;
        }
    };
    return SubmissionService = _classThis;
})();
export { SubmissionService };
