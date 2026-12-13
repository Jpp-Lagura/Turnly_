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
import { Controller, Post, Get, Delete, UseGuards, UseInterceptors, BadRequestException, } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { mkdirSync } from 'fs';
import { extname, join } from 'path';
import { randomUUID } from 'crypto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam, ApiConsumes, ApiBody, ApiProduces, } from '@nestjs/swagger';
const uploadDirectory = join(process.cwd(), 'uploads', 'assignments');
const allowedExtensions = [
    '.pdf',
    '.doc',
    '.docx',
    '.ppt',
    '.pptx',
    '.xls',
    '.xlsx',
    '.txt',
    '.png',
    '.jpg',
    '.jpeg',
];
const allowedMimeTypes = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/plain',
    'image/png',
    'image/jpeg',
];
let AssignmentFileController = (() => {
    let _classDecorators = [ApiTags('Assignment Files'), ApiBearerAuth('JWT-auth'), Controller(), UseGuards(JwtAuthGuard, RolesGuard)];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _instanceExtraInitializers = [];
    let _upload_decorators;
    let _findAll_decorators;
    let _download_decorators;
    let _remove_decorators;
    var AssignmentFileController = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _upload_decorators = [Post('assignments/:assignmentId/files'), Roles('Faculty'), UseInterceptors(FileInterceptor('file', {
                    storage: diskStorage({
                        destination: (_req, _file, callback) => {
                            mkdirSync(uploadDirectory, { recursive: true });
                            callback(null, uploadDirectory);
                        },
                        filename: (_req, file, callback) => {
                            const extension = extname(file.originalname).toLowerCase();
                            callback(null, `${randomUUID()}${extension}`);
                        },
                    }),
                    limits: {
                        fileSize: 10 * 1024 * 1024,
                    },
                    fileFilter: (_req, file, callback) => {
                        const extension = extname(file.originalname).toLowerCase();
                        if (!allowedExtensions.includes(extension) ||
                            !allowedMimeTypes.includes(file.mimetype)) {
                            return callback(new BadRequestException('Unsupported file type. Upload PDF, Word, PowerPoint, Excel, TXT, or image files only.'), false);
                        }
                        callback(null, true);
                    },
                })), ApiOperation({
                    summary: 'Upload an assignment file',
                    description: 'Allows a Faculty member to upload a file to an assignment they manage. Accepted formats include PDF, Word, PowerPoint, Excel, TXT, and images. Maximum file size is 10 MB.',
                }), ApiParam({
                    name: 'assignmentId',
                    type: Number,
                    example: 1,
                    description: 'ID of the assignment where the file will be uploaded.',
                }), ApiConsumes('multipart/form-data'), ApiBody({
                    schema: {
                        type: 'object',
                        properties: {
                            file: {
                                type: 'string',
                                format: 'binary',
                                description: 'Assignment file to upload. Maximum size: 10 MB.',
                            },
                        },
                        required: ['file'],
                    },
                }), ApiResponse({
                    status: 201,
                    description: 'Assignment file uploaded successfully.',
                }), ApiResponse({
                    status: 400,
                    description: 'Unsupported file type, missing file, or file exceeds the size limit.',
                }), ApiResponse({
                    status: 404,
                    description: 'Assignment not found.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. A valid JWT token is required.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Faculty access is required or the assignment does not belong to this Faculty member.',
                })];
            _findAll_decorators = [Get('assignments/:assignmentId/files'), Roles('Faculty', 'Student'), ApiOperation({
                    summary: 'View assignment files',
                    description: 'Allows Faculty members and enrolled Students to view the files attached to an assignment. Access depends on the authenticated user role.',
                }), ApiParam({
                    name: 'assignmentId',
                    type: Number,
                    example: 1,
                    description: 'ID of the assignment.',
                }), ApiResponse({
                    status: 200,
                    description: 'Assignment files retrieved successfully.',
                }), ApiResponse({
                    status: 404,
                    description: 'Assignment not found or inaccessible.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. A valid JWT token is required.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Only Faculty and Student accounts can access this endpoint.',
                })];
            _download_decorators = [Get('assignment-files/:id/download'), Roles('Faculty', 'Student'), ApiOperation({
                    summary: 'Download an assignment file',
                    description: 'Allows Faculty members and Students with access to the assignment to download an attached file.',
                }), ApiParam({
                    name: 'id',
                    type: Number,
                    example: 1,
                    description: 'ID of the assignment file.',
                }), ApiProduces('application/octet-stream'), ApiResponse({
                    status: 200,
                    description: 'Assignment file downloaded successfully.',
                }), ApiResponse({
                    status: 404,
                    description: 'Assignment file not found.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. A valid JWT token is required.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. The user does not have permission to download this file.',
                })];
            _remove_decorators = [Delete('assignment-files/:id'), Roles('Faculty'), ApiOperation({
                    summary: 'Delete an assignment file',
                    description: 'Allows a Faculty member to delete a file attached to an assignment they manage.',
                }), ApiParam({
                    name: 'id',
                    type: Number,
                    example: 1,
                    description: 'ID of the assignment file to delete.',
                }), ApiResponse({
                    status: 200,
                    description: 'Assignment file deleted successfully.',
                }), ApiResponse({
                    status: 404,
                    description: 'Assignment file not found.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. A valid JWT token is required.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Faculty access is required or the file does not belong to this Faculty member.',
                })];
            __esDecorate(this, null, _upload_decorators, { kind: "method", name: "upload", static: false, private: false, access: { has: obj => "upload" in obj, get: obj => obj.upload }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _findAll_decorators, { kind: "method", name: "findAll", static: false, private: false, access: { has: obj => "findAll" in obj, get: obj => obj.findAll }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _download_decorators, { kind: "method", name: "download", static: false, private: false, access: { has: obj => "download" in obj, get: obj => obj.download }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _remove_decorators, { kind: "method", name: "remove", static: false, private: false, access: { has: obj => "remove" in obj, get: obj => obj.remove }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            AssignmentFileController = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        assignmentFileService = __runInitializers(this, _instanceExtraInitializers);
        constructor(assignmentFileService) {
            this.assignmentFileService = assignmentFileService;
        }
        // FACULTY: Upload a file to their own assignment
        upload(req, assignmentId, file) {
            return this.assignmentFileService.upload(req.user.userId, assignmentId, file);
        }
        // FACULTY AND STUDENT: View assignment files
        findAll(req, assignmentId) {
            if (req.user.role === 'Faculty') {
                return this.assignmentFileService.findAllForFaculty(req.user.userId, assignmentId);
            }
            return this.assignmentFileService.findAllForStudent(req.user.userId, assignmentId);
        }
        // FACULTY AND STUDENT: Download an assignment file
        async download(req, id, res) {
            const file = req.user.role === 'Faculty'
                ? await this.assignmentFileService.downloadForFaculty(req.user.userId, id)
                : await this.assignmentFileService.downloadForStudent(req.user.userId, id);
            return res.download(file.filePath, file.fileName);
        }
        // FACULTY: Delete a file from their own assignment
        remove(req, id) {
            return this.assignmentFileService.remove(req.user.userId, id);
        }
    };
    return AssignmentFileController = _classThis;
})();
export { AssignmentFileController };
