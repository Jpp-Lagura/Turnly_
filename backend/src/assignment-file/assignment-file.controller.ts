
import {
  Controller,
  Post,
  Get,
  Delete,
  Param,
  ParseIntPipe,
  Req,
  Res,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';

import type { Request, Response } from 'express';

import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';

import { mkdirSync } from 'fs';
import { extname } from 'path';
import { randomUUID } from 'crypto';

import { resolveUploadsSubdir } from '../common/upload-paths.js';

import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';

import { AssignmentFileService } from './assignment-file.service.js';

import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiConsumes,
  ApiBody,
  ApiProduces,
} from '@nestjs/swagger';

interface AuthenticatedRequest extends Request {
  user: {
    userId: number;
    email: string;
    role: string;
  };
}

const getUploadDirectory = () => resolveUploadsSubdir('assignments');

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

@ApiTags('Assignment Files')
@ApiBearerAuth('JWT-auth')
@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class AssignmentFileController {
  constructor(
    private readonly assignmentFileService: AssignmentFileService,
  ) {}

  // FACULTY: Upload a file to their own assignment
  @Post('assignments/:assignmentId/files')
  @Roles('Faculty')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: (_req, _file, callback) => {
          const uploadDirectory = getUploadDirectory();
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

        if (
          !allowedExtensions.includes(extension) ||
          !allowedMimeTypes.includes(file.mimetype)
        ) {
          return callback(
            new BadRequestException(
              'Unsupported file type. Upload PDF, Word, PowerPoint, Excel, TXT, or image files only.',
            ),
            false,
          );
        }

        callback(null, true);
      },
    }),
  )
  @ApiOperation({
    summary: 'Upload an assignment file',
    description: 'Allows a Faculty member to upload a file to an assignment they manage. Accepted formats include PDF, Word, PowerPoint, Excel, TXT, and images. Maximum file size is 10 MB.',
  })
  @ApiParam({
    name: 'assignmentId',
    type: Number,
    example: 1,
    description: 'ID of the assignment where the file will be uploaded.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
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
  })
  @ApiResponse({
    status: 201,
    description: 'Assignment file uploaded successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Unsupported file type, missing file, or file exceeds the size limit.',
  })
  @ApiResponse({
    status: 404,
    description: 'Assignment not found.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. A valid JWT token is required.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Faculty access is required or the assignment does not belong to this Faculty member.',
  })
  upload(
    @Req() req: AuthenticatedRequest,
    @Param('assignmentId', ParseIntPipe) assignmentId: number,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.assignmentFileService.upload(
      req.user.userId,
      assignmentId,
      file,
    );
  }

  // FACULTY AND STUDENT: View assignment files
  @Get('assignments/:assignmentId/files')
  @Roles('Faculty', 'Student')
  @ApiOperation({
    summary: 'View assignment files',
    description: 'Allows Faculty members and enrolled Students to view the files attached to an assignment. Access depends on the authenticated user role.',
  })
  @ApiParam({
    name: 'assignmentId',
    type: Number,
    example: 1,
    description: 'ID of the assignment.',
  })
  @ApiResponse({
    status: 200,
    description: 'Assignment files retrieved successfully.',
  })
  @ApiResponse({
    status: 404,
    description: 'Assignment not found or inaccessible.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. A valid JWT token is required.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Only Faculty and Student accounts can access this endpoint.',
  })
  findAll(
    @Req() req: AuthenticatedRequest,
    @Param('assignmentId', ParseIntPipe) assignmentId: number,
  ) {
    if (req.user.role === 'Faculty') {
      return this.assignmentFileService.findAllForFaculty(
        req.user.userId,
        assignmentId,
      );
    }

    return this.assignmentFileService.findAllForStudent(
      req.user.userId,
      assignmentId,
    );
  }

  // FACULTY AND STUDENT: Download an assignment file
  @Get('assignment-files/:id/download')
  @Roles('Faculty', 'Student')
  @ApiOperation({
    summary: 'Download an assignment file',
    description: 'Allows Faculty members and Students with access to the assignment to download an attached file.',
  })
  @ApiParam({
    name: 'id',
    type: Number,
    example: 1,
    description: 'ID of the assignment file.',
  })
  @ApiProduces('application/octet-stream')
  @ApiResponse({
    status: 200,
    description: 'Assignment file downloaded successfully.',
  })
  @ApiResponse({
    status: 404,
    description: 'Assignment file not found.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. A valid JWT token is required.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. The user does not have permission to download this file.',
  })
  async download(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Res() res: Response,
  ) {
    const file =
      req.user.role === 'Faculty'
        ? await this.assignmentFileService.downloadForFaculty(
            req.user.userId,
            id,
          )
        : await this.assignmentFileService.downloadForStudent(
            req.user.userId,
            id,
          );

    return res.download(file.filePath, file.fileName);
  }

  // FACULTY: Delete a file from their own assignment
  @Delete('assignment-files/:id')
  @Roles('Faculty')
  @ApiOperation({
    summary: 'Delete an assignment file',
    description: 'Allows a Faculty member to delete a file attached to an assignment they manage.',
  })
  @ApiParam({
    name: 'id',
    type: Number,
    example: 1,
    description: 'ID of the assignment file to delete.',
  })
  @ApiResponse({
    status: 200,
    description: 'Assignment file deleted successfully.',
  })
  @ApiResponse({
    status: 404,
    description: 'Assignment file not found.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. A valid JWT token is required.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Faculty access is required or the file does not belong to this Faculty member.',
  })
  remove(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.assignmentFileService.remove(
      req.user.userId,
      id,
    );
  }
}
