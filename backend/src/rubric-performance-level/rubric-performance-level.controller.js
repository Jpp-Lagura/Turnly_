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
import { Controller, Get, Post, Patch, Delete, UseGuards, } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam, ApiBody, } from '@nestjs/swagger';
import { CreatePerformanceLevelDto } from './dto/create-performance-level.dto.js';
import { UpdatePerformanceLevelDto } from './dto/update-performance-level.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
let RubricPerformanceLevelController = (() => {
    let _classDecorators = [ApiTags('Rubric Performance Levels'), ApiBearerAuth('JWT-auth'), Controller('courses/:courseId/performance-levels'), UseGuards(JwtAuthGuard, RolesGuard)];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _instanceExtraInitializers = [];
    let _createDefaults_decorators;
    let _create_decorators;
    let _findAll_decorators;
    let _findOne_decorators;
    let _update_decorators;
    let _remove_decorators;
    var RubricPerformanceLevelController = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _createDefaults_decorators = [Post('defaults'), Roles('Faculty'), ApiOperation({
                    summary: 'Create default performance levels',
                    description: 'Creates four default performance levels for the Faculty member’s own course. This is allowed only when no performance levels exist yet.',
                }), ApiParam({
                    name: 'courseId',
                    type: Number,
                    description: 'ID of the course',
                    example: 1,
                }), ApiResponse({
                    status: 201,
                    description: 'Default performance levels created successfully.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. JWT token is missing or invalid.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Faculty can manage only their own courses.',
                }), ApiResponse({
                    status: 404,
                    description: 'Course not found.',
                }), ApiResponse({
                    status: 409,
                    description: 'Performance levels already exist for this course.',
                })];
            _create_decorators = [Post(), Roles('Faculty'), ApiOperation({
                    summary: 'Create a custom performance level',
                    description: 'Allows Faculty to create a custom performance level for their own course. The percentage range must be between 0 and 100 and must not overlap with an existing level.',
                }), ApiParam({
                    name: 'courseId',
                    type: Number,
                    description: 'ID of the course',
                    example: 1,
                }), ApiBody({
                    type: CreatePerformanceLevelDto,
                }), ApiResponse({
                    status: 201,
                    description: 'Performance level created successfully.',
                }), ApiResponse({
                    status: 400,
                    description: 'Invalid percentage range.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. JWT token is missing or invalid.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Faculty can manage only their own courses.',
                }), ApiResponse({
                    status: 404,
                    description: 'Course not found.',
                }), ApiResponse({
                    status: 409,
                    description: 'Percentage range overlaps with an existing level or the level name already exists.',
                })];
            _findAll_decorators = [Get(), Roles('Faculty', 'Student'), ApiOperation({
                    summary: 'View all course performance levels',
                    description: 'Allows the Faculty managing the course and Students actively enrolled in the course to view its performance levels.',
                }), ApiParam({
                    name: 'courseId',
                    type: Number,
                    description: 'ID of the course',
                    example: 1,
                }), ApiResponse({
                    status: 200,
                    description: 'Performance levels retrieved successfully.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. JWT token is missing or invalid.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Faculty must own the course, and Students must be actively enrolled.',
                }), ApiResponse({
                    status: 404,
                    description: 'Course not found.',
                })];
            _findOne_decorators = [Get(':levelId'), Roles('Faculty', 'Student'), ApiOperation({
                    summary: 'View one performance level',
                    description: 'Allows the Faculty managing the course and Students actively enrolled in the course to view one specific performance level.',
                }), ApiParam({
                    name: 'courseId',
                    type: Number,
                    description: 'ID of the course',
                    example: 1,
                }), ApiParam({
                    name: 'levelId',
                    type: Number,
                    description: 'ID of the performance level',
                    example: 1,
                }), ApiResponse({
                    status: 200,
                    description: 'Performance level retrieved successfully.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. JWT token is missing or invalid.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Faculty must own the course, and Students must be actively enrolled.',
                }), ApiResponse({
                    status: 404,
                    description: 'Course or performance level not found.',
                })];
            _update_decorators = [Patch(':levelId'), Roles('Faculty'), ApiOperation({
                    summary: 'Update a performance level',
                    description: 'Allows Faculty to update a performance level in their own course. Percentage ranges must remain valid and cannot overlap with other levels.',
                }), ApiParam({
                    name: 'courseId',
                    type: Number,
                    description: 'ID of the course',
                    example: 1,
                }), ApiParam({
                    name: 'levelId',
                    type: Number,
                    description: 'ID of the performance level',
                    example: 1,
                }), ApiBody({
                    type: UpdatePerformanceLevelDto,
                }), ApiResponse({
                    status: 200,
                    description: 'Performance level updated successfully.',
                }), ApiResponse({
                    status: 400,
                    description: 'Invalid percentage range.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. JWT token is missing or invalid.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Faculty can manage only their own courses.',
                }), ApiResponse({
                    status: 404,
                    description: 'Course or performance level not found.',
                }), ApiResponse({
                    status: 409,
                    description: 'Percentage range overlaps with another level or the level name already exists.',
                })];
            _remove_decorators = [Delete(':levelId'), Roles('Faculty'), ApiOperation({
                    summary: 'Delete a performance level',
                    description: 'Allows Faculty to delete a performance level from their own course, provided that the level has not been used in grading records.',
                }), ApiParam({
                    name: 'courseId',
                    type: Number,
                    description: 'ID of the course',
                    example: 1,
                }), ApiParam({
                    name: 'levelId',
                    type: Number,
                    description: 'ID of the performance level',
                    example: 1,
                }), ApiResponse({
                    status: 200,
                    description: 'Performance level deleted successfully.',
                }), ApiResponse({
                    status: 400,
                    description: 'Performance level cannot be deleted because it is already used in grading records.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. JWT token is missing or invalid.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Faculty can manage only their own courses.',
                }), ApiResponse({
                    status: 404,
                    description: 'Course or performance level not found.',
                })];
            __esDecorate(this, null, _createDefaults_decorators, { kind: "method", name: "createDefaults", static: false, private: false, access: { has: obj => "createDefaults" in obj, get: obj => obj.createDefaults }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _create_decorators, { kind: "method", name: "create", static: false, private: false, access: { has: obj => "create" in obj, get: obj => obj.create }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _findAll_decorators, { kind: "method", name: "findAll", static: false, private: false, access: { has: obj => "findAll" in obj, get: obj => obj.findAll }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _findOne_decorators, { kind: "method", name: "findOne", static: false, private: false, access: { has: obj => "findOne" in obj, get: obj => obj.findOne }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _update_decorators, { kind: "method", name: "update", static: false, private: false, access: { has: obj => "update" in obj, get: obj => obj.update }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _remove_decorators, { kind: "method", name: "remove", static: false, private: false, access: { has: obj => "remove" in obj, get: obj => obj.remove }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            RubricPerformanceLevelController = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        rubricPerformanceLevelService = __runInitializers(this, _instanceExtraInitializers);
        constructor(rubricPerformanceLevelService) {
            this.rubricPerformanceLevelService = rubricPerformanceLevelService;
        }
        // Faculty: Create default performance levels for their own course.
        createDefaults(courseId, req) {
            return this.rubricPerformanceLevelService.createDefaults(courseId, req.user.userId);
        }
        // Faculty: Create a custom performance level.
        create(courseId, dto, req) {
            return this.rubricPerformanceLevelService.create(courseId, dto, req.user.userId);
        }
        // Faculty and actively enrolled Students: View all levels.
        findAll(courseId, req) {
            return this.rubricPerformanceLevelService.findAll(courseId, req.user.userId, req.user.role);
        }
        // Faculty and actively enrolled Students: View one level.
        findOne(courseId, levelId, req) {
            return this.rubricPerformanceLevelService.findOne(courseId, levelId, req.user.userId, req.user.role);
        }
        // Faculty: Update a level in their own course.
        update(courseId, levelId, dto, req) {
            return this.rubricPerformanceLevelService.update(courseId, levelId, dto, req.user.userId);
        }
        // Faculty: Delete a level in their own course.
        remove(courseId, levelId, req) {
            return this.rubricPerformanceLevelService.remove(courseId, levelId, req.user.userId);
        }
    };
    return RubricPerformanceLevelController = _classThis;
})();
export { RubricPerformanceLevelController };
