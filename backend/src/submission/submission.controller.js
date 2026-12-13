var __runInitializers = (this && this.__runInitializers) || function (thisArg, initializers, value) {
    var useValue = arguments.length > 2;
    for (var i = 0; i < initializers.length; i++) {
        value = useValue ? initializers[i].call(thisArg, value) : initializers[i].call(thisArg);
    }
    return useValue ? value : void 0;
};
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
import { Controller, Get, Post, UseGuards, UseInterceptors, BadRequestException, NotFoundException, } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { mkdirSync } from 'node:fs';
import { extname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam, ApiConsumes, ApiBody, ApiProduces, } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { decimal, decimalOrUndefined, dateValue, requiredString, submissionStatus, toInteger, } from '../common/resource-api.helpers.js';
const submissionStorage = diskStorage({
    destination: (req, file, callback) => {
        const uploadPath = join(process.cwd(), 'uploads', 'submissions');
        mkdirSync(uploadPath, { recursive: true });
        callback(null, uploadPath);
    },
    filename: (req, file, callback) => {
        const extension = extname(file.originalname).toLowerCase();
        callback(null, `${randomUUID()}${extension}`);
    },
});
const submissionFileFilter = (req, file, callback) => {
    const allowedExtensions = [
        '.pdf',
        '.doc',
        '.docx',
        '.png',
        '.jpg',
        '.jpeg',
        '.zip',
    ];
    const extension = extname(file.originalname).toLowerCase();
    if (!allowedExtensions.includes(extension)) {
        return callback(new BadRequestException('Only PDF, DOC, DOCX, PNG, JPG, JPEG, and ZIP files are allowed.'), false);
    }
    callback(null, true);
};
let SubmissionController = (() => {
    let _classDecorators = [ApiTags('Student Submissions'), ApiBearerAuth('JWT-auth'), Controller(), UseGuards(JwtAuthGuard, RolesGuard)];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _instanceExtraInitializers = [];
    let _findAllWorkspaceSubmissions_decorators;
    let _createSubmissionMetadata_decorators;
    let _updateWorkspaceSubmission_decorators;
    let _submit_decorators;
    let _findMySubmission_decorators;
    let _findAllForFaculty_decorators;
    let _findOne_decorators;
    let _download_decorators;
    var SubmissionController = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _findAllWorkspaceSubmissions_decorators = [Get('submissions')];
            _createSubmissionMetadata_decorators = [Post('submissions'), Roles('Student')];
            _updateWorkspaceSubmission_decorators = [Patch('submissions/:id')];
            _submit_decorators = [Post('assignments/:assignmentId/submissions'), Roles('Student'), UseInterceptors(FileInterceptor('file', {
                    storage: submissionStorage,
                    fileFilter: submissionFileFilter,
                    limits: {
                        fileSize: 10 * 1024 * 1024,
                    },
                })), ApiOperation({
                    summary: 'Submit or replace an assignment file',
                    description: 'Allows a Student to upload or replace their assignment submission. Accepted extensions: PDF, DOC, DOCX, PNG, JPG, JPEG, and ZIP. Maximum file size: 10 MB.',
                }), ApiParam({
                    name: 'assignmentId',
                    type: Number,
                    description: 'ID of the assignment',
                    example: 1,
                }), ApiConsumes('multipart/form-data'), ApiBody({
                    schema: {
                        type: 'object',
                        properties: {
                            file: {
                                type: 'string',
                                format: 'binary',
                                description: 'Assignment file to upload (maximum 10 MB).',
                            },
                        },
                        required: ['file'],
                    },
                }), ApiResponse({
                    status: 201,
                    description: 'Assignment submitted successfully.',
                }), ApiResponse({
                    status: 400,
                    description: 'Invalid file type, missing file, or invalid assignment ID.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. JWT token is missing or invalid.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Only Students can submit assignments.',
                }), ApiResponse({
                    status: 404,
                    description: 'Assignment not found.',
                })];
            _findMySubmission_decorators = [Get('assignments/:assignmentId/submissions/my'), Roles('Student'), ApiOperation({
                    summary: 'View my assignment submission',
                    description: 'Allows a Student to view their own submission for a specific assignment.',
                }), ApiParam({
                    name: 'assignmentId',
                    type: Number,
                    description: 'ID of the assignment',
                    example: 1,
                }), ApiResponse({
                    status: 200,
                    description: 'Student submission retrieved successfully.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. JWT token is missing or invalid.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Only Students can access this endpoint.',
                }), ApiResponse({
                    status: 404,
                    description: 'Assignment or student submission not found.',
                })];
            _findAllForFaculty_decorators = [Get('assignments/:assignmentId/submissions'), Roles('Faculty'), ApiOperation({
                    summary: 'View all submissions for an assignment',
                    description: 'Allows Faculty to view all student submissions for an assignment they manage.',
                }), ApiParam({
                    name: 'assignmentId',
                    type: Number,
                    description: 'ID of the assignment',
                    example: 1,
                }), ApiResponse({
                    status: 200,
                    description: 'Assignment submissions retrieved successfully.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. JWT token is missing or invalid.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Only the Faculty managing the course can access submissions.',
                }), ApiResponse({
                    status: 404,
                    description: 'Assignment not found.',
                })];
            _findOne_decorators = [Get('assignments/:assignmentId/submissions/:id'), Roles('Faculty', 'Student'), ApiOperation({
                    summary: 'View one assignment submission',
                    description: 'Allows Faculty or a Student to view a specific submission, subject to service-level access checks.',
                }), ApiParam({
                    name: 'assignmentId',
                    type: Number,
                    description: 'ID of the assignment',
                    example: 1,
                }), ApiParam({
                    name: 'id',
                    type: Number,
                    description: 'ID of the submission',
                    example: 1,
                }), ApiResponse({
                    status: 200,
                    description: 'Submission retrieved successfully.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. JWT token is missing or invalid.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. User cannot access this submission.',
                }), ApiResponse({
                    status: 404,
                    description: 'Assignment or submission not found.',
                })];
            _download_decorators = [Get('assignments/:assignmentId/submissions/:id/download'), Roles('Faculty', 'Student'), ApiOperation({
                    summary: 'Download a submission file',
                    description: 'Allows Faculty or the submitting Student to download an assignment submission file, subject to service-level access checks.',
                }), ApiParam({
                    name: 'assignmentId',
                    type: Number,
                    description: 'ID of the assignment',
                    example: 1,
                }), ApiParam({
                    name: 'id',
                    type: Number,
                    description: 'ID of the submission',
                    example: 1,
                }), ApiProduces('application/octet-stream'), ApiResponse({
                    status: 200,
                    description: 'Submission file downloaded successfully.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. JWT token is missing or invalid.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. User cannot download this submission.',
                }), ApiResponse({
                    status: 404,
                    description: 'Assignment, submission, or file not found.',
                })];
            __esDecorate(this, null, _findAllWorkspaceSubmissions_decorators, { kind: "method", name: "findAllWorkspaceSubmissions", static: false, private: false, access: { has: obj => "findAllWorkspaceSubmissions" in obj, get: obj => obj.findAllWorkspaceSubmissions }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _createSubmissionMetadata_decorators, { kind: "method", name: "createSubmissionMetadata", static: false, private: false, access: { has: obj => "createSubmissionMetadata" in obj, get: obj => obj.createSubmissionMetadata }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _updateWorkspaceSubmission_decorators, { kind: "method", name: "updateWorkspaceSubmission", static: false, private: false, access: { has: obj => "updateWorkspaceSubmission" in obj, get: obj => obj.updateWorkspaceSubmission }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _submit_decorators, { kind: "method", name: "submit", static: false, private: false, access: { has: obj => "submit" in obj, get: obj => obj.submit }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _findMySubmission_decorators, { kind: "method", name: "findMySubmission", static: false, private: false, access: { has: obj => "findMySubmission" in obj, get: obj => obj.findMySubmission }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _findAllForFaculty_decorators, { kind: "method", name: "findAllForFaculty", static: false, private: false, access: { has: obj => "findAllForFaculty" in obj, get: obj => obj.findAllForFaculty }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _findOne_decorators, { kind: "method", name: "findOne", static: false, private: false, access: { has: obj => "findOne" in obj, get: obj => obj.findOne }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _download_decorators, { kind: "method", name: "download", static: false, private: false, access: { has: obj => "download" in obj, get: obj => obj.download }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            SubmissionController = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        submissionService = __runInitializers(this, _instanceExtraInitializers);
        prisma;
        constructor(submissionService, prisma) {
            this.submissionService = submissionService;
            this.prisma = prisma;
        }
        async findAllWorkspaceSubmissions(req) {
            const where = req.user.role === 'Student'
                ? { student: { userId: req.user.userId } }
                : req.user.role === 'Faculty'
                    ? { assignment: { course: { faculty: { userId: req.user.userId } } } }
                    : {};
            const rows = await this.prisma.submission.findMany({
                where,
                include: { grading: true },
                orderBy: { submittedAt: 'desc' },
            });
            return rows.map((row) => ({
                id: row.submissionId,
                assignmentId: row.assignmentId,
                studentId: row.studentId,
                fileName: row.fileName,
                filePath: row.filePath,
                fileSize: row.fileSize,
                pages: row.pages,
                note: row.note,
                submittedAt: row.submittedAt,
                status: row.status.toLowerCase(),
                score: row.grading?.score ?? null,
                draftScore: row.draftScore,
                draftRubricScores: row.draftRubricScores,
                draftFeedback: row.draftFeedback,
            }));
        }
        async createSubmissionMetadata(body, req) {
            const student = await this.prisma.student.findUnique({
                where: { userId: req.user.userId },
            });
            if (!student)
                throw new NotFoundException('Student profile not found.');
            const studentId = toInteger(body.studentId, 'studentId');
            if (studentId !== student.studentId) {
                throw new NotFoundException('Student profile not found.');
            }
            const assignmentId = toInteger(body.assignmentId, 'assignmentId');
            const assignment = await this.prisma.assignment.findUnique({
                where: { assignmentId },
            });
            if (!assignment || assignment.status !== 'published') {
                throw new NotFoundException('Assignment not found.');
            }
            const enrollment = await this.prisma.enrollment.findFirst({
                where: { studentId, courseId: assignment.courseId, status: 'Active' },
            });
            if (!enrollment)
                throw new NotFoundException('Assignment not found.');
            const submittedAt = new Date();
            const submission = await this.prisma.submission.create({
                data: {
                    assignmentId,
                    studentId,
                    fileName: requiredString(body.fileName, 'fileName'),
                    filePath: null,
                    fileSize: body.fileSize == null ? null : String(body.fileSize),
                    pages: body.pages == null ? null : toInteger(body.pages, 'pages'),
                    note: body.note == null ? null : String(body.note),
                    submittedAt,
                    status: submittedAt > assignment.dueDate ? 'Late' : 'Submitted',
                },
            });
            return {
                id: submission.submissionId,
                assignmentId: submission.assignmentId,
                studentId: submission.studentId,
                fileName: submission.fileName,
                filePath: submission.filePath,
                fileSize: submission.fileSize,
                pages: submission.pages,
                note: submission.note,
                submittedAt: submission.submittedAt,
                status: submission.status.toLowerCase(),
                score: null,
                draftScore: submission.draftScore,
                draftRubricScores: submission.draftRubricScores,
                draftFeedback: submission.draftFeedback,
            };
        }
        async updateWorkspaceSubmission(id, body, req) {
            const existing = await this.prisma.submission.findUnique({
                where: { submissionId: id },
                include: { assignment: { include: { course: true } }, grading: true },
            });
            if (!existing)
                throw new NotFoundException('Submission not found.');
            if (req.user.role === 'Student') {
                const student = await this.prisma.student.findUnique({
                    where: { userId: req.user.userId },
                });
                if (!student || existing.studentId !== student.studentId) {
                    throw new NotFoundException('Submission not found.');
                }
                if (existing.status === 'Graded') {
                    throw new BadRequestException('This submission has already been graded.');
                }
            }
            else if (req.user.role === 'Faculty') {
                const faculty = await this.prisma.faculty.findUnique({
                    where: { userId: req.user.userId },
                });
                if (!faculty || existing.assignment.course.facultyId !== faculty.facultyId) {
                    throw new NotFoundException('Submission not found.');
                }
            }
            const isStudent = req.user.role === 'Student';
            const submittedAt = isStudent ? new Date() : undefined;
            const status = isStudent
                ? submittedAt !== undefined && submittedAt > existing.assignment.dueDate
                    ? 'Late'
                    : 'Submitted'
                : submissionStatus(body.status, existing.status);
            const submission = await this.prisma.submission.update({
                where: { submissionId: id },
                data: {
                    status,
                    submittedAt: submittedAt ??
                        (body.submittedAt ? dateValue(body.submittedAt, 'submittedAt') : undefined),
                    fileName: typeof body.fileName === 'string' ? body.fileName : undefined,
                    fileSize: body.fileSize === null
                        ? null
                        : body.fileSize === undefined
                            ? undefined
                            : String(body.fileSize),
                    draftScore: isStudent ? null : decimalOrUndefined(body.draftScore),
                    draftRubricScores: isStudent ? null : body.draftRubricScores,
                    draftFeedback: isStudent
                        ? null
                        : typeof body.draftFeedback === 'string'
                            ? body.draftFeedback
                            : undefined,
                    note: typeof body.note === 'string'
                        ? body.note
                        : body.note === null
                            ? null
                            : undefined,
                },
            });
            let grading = existing.grading;
            if (body.score !== undefined && req.user.role !== 'Student') {
                const faculty = await this.prisma.faculty.findUnique({
                    where: { userId: req.user.userId },
                });
                if (!faculty && req.user.role !== 'Admin') {
                    throw new NotFoundException('Faculty profile not found.');
                }
                if (faculty) {
                    grading = await this.prisma.grading.upsert({
                        where: { submissionId: id },
                        create: {
                            submissionId: id,
                            facultyId: faculty.facultyId,
                            score: decimal(body.score, 'score'),
                            feedback: typeof body.feedback === 'string' ? body.feedback : undefined,
                        },
                        update: {
                            score: decimal(body.score, 'score'),
                            feedback: typeof body.feedback === 'string' ? body.feedback : undefined,
                        },
                    });
                }
            }
            return {
                id: submission.submissionId,
                assignmentId: submission.assignmentId,
                studentId: submission.studentId,
                status: submission.status.toLowerCase(),
                score: grading?.score ?? null,
                draftScore: submission.draftScore,
                draftRubricScores: submission.draftRubricScores,
                draftFeedback: submission.draftFeedback,
            };
        }
        // STUDENT: Submit or replace assignment file
        submit(req, assignmentId, file) {
            return this.submissionService.submit(req.user.userId, assignmentId, file);
        }
        // STUDENT: View own submission
        findMySubmission(req, assignmentId) {
            return this.submissionService.findMySubmission(req.user.userId, assignmentId);
        }
        // FACULTY: View all submissions for an assignment
        findAllForFaculty(req, assignmentId) {
            return this.submissionService.findAllForFaculty(req.user.userId, assignmentId);
        }
        // FACULTY OR STUDENT: View one submission
        findOne(req, assignmentId, id) {
            return this.submissionService.findOne(req.user.userId, req.user.role, assignmentId, id);
        }
        // FACULTY OR STUDENT: Download submission file
        async download(req, assignmentId, id, res) {
            const submission = await this.submissionService.getSubmissionForDownload(req.user.userId, req.user.role, assignmentId, id);
            if (!submission.filePath) {
                throw new NotFoundException('Submission file not found.');
            }
            return res.download(submission.filePath, submission.fileName);
        }
    };
    return SubmissionController = _classThis;
})();
export { SubmissionController };
