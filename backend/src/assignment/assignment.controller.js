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
import { Controller, Post, Get, Patch, Delete, UseGuards, } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam, ApiBody, } from '@nestjs/swagger';
import { CreateAssignmentDto } from './dto/create-assignment.dto.js';
import { UpdateAssignmentDto } from './dto/update-assignment.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
let AssignmentController = (() => {
    let _classDecorators = [ApiTags('Assignments'), ApiBearerAuth('JWT-auth'), Controller('assignments'), UseGuards(JwtAuthGuard, RolesGuard)];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _instanceExtraInitializers = [];
    let _create_decorators;
    let _findAll_decorators;
    let _findOne_decorators;
    let _update_decorators;
    let _remove_decorators;
    var AssignmentController = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _create_decorators = [Post(), Roles('Faculty'), ApiOperation({
                    summary: 'Create an assignment',
                    description: 'Allows a Faculty member to create an assignment for a course they manage.',
                }), ApiBody({
                    type: CreateAssignmentDto,
                }), ApiResponse({
                    status: 201,
                    description: 'Assignment created successfully.',
                }), ApiResponse({
                    status: 400,
                    description: 'Invalid assignment information.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. A valid JWT token is required.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Faculty access is required or the Faculty member does not manage the specified course.',
                }), ApiResponse({
                    status: 404,
                    description: 'Course not found.',
                })];
            _findAll_decorators = [Get(), Roles('Faculty', 'Student', 'Admin'), ApiOperation({
                    summary: 'View all assignments',
                    description: 'Retrieves assignments belonging to courses managed by the authenticated Faculty member.',
                }), ApiResponse({
                    status: 200,
                    description: 'Assignments retrieved successfully.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. A valid JWT token is required.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Faculty access is required.',
                })];
            _findOne_decorators = [Get(':id'), Roles('Faculty', 'Student', 'Admin'), ApiOperation({
                    summary: 'View one assignment',
                    description: 'Retrieves a specific assignment belonging to a course managed by the authenticated Faculty member.',
                }), ApiParam({
                    name: 'id',
                    type: Number,
                    example: 1,
                    description: 'ID of the assignment.',
                }), ApiResponse({
                    status: 200,
                    description: 'Assignment retrieved successfully.',
                }), ApiResponse({
                    status: 404,
                    description: 'Assignment not found or does not belong to a course managed by this Faculty member.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. A valid JWT token is required.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Faculty access is required.',
                })];
            _update_decorators = [Patch(':id'), Roles('Faculty'), ApiOperation({
                    summary: 'Update an assignment',
                    description: 'Allows a Faculty member to update an assignment they manage.',
                }), ApiParam({
                    name: 'id',
                    type: Number,
                    example: 1,
                    description: 'ID of the assignment to update.',
                }), ApiBody({
                    type: UpdateAssignmentDto,
                }), ApiResponse({
                    status: 200,
                    description: 'Assignment updated successfully.',
                }), ApiResponse({
                    status: 400,
                    description: 'Invalid assignment information.',
                }), ApiResponse({
                    status: 404,
                    description: 'Assignment not found.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. A valid JWT token is required.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Faculty access is required.',
                })];
            _remove_decorators = [Delete(':id'), Roles('Faculty'), ApiOperation({
                    summary: 'Delete an assignment',
                    description: 'Allows a Faculty member to delete an assignment they manage.',
                }), ApiParam({
                    name: 'id',
                    type: Number,
                    example: 1,
                    description: 'ID of the assignment to delete.',
                }), ApiResponse({
                    status: 200,
                    description: 'Assignment deleted successfully.',
                }), ApiResponse({
                    status: 404,
                    description: 'Assignment not found.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. A valid JWT token is required.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Faculty access is required.',
                })];
            __esDecorate(this, null, _create_decorators, { kind: "method", name: "create", static: false, private: false, access: { has: obj => "create" in obj, get: obj => obj.create }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _findAll_decorators, { kind: "method", name: "findAll", static: false, private: false, access: { has: obj => "findAll" in obj, get: obj => obj.findAll }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _findOne_decorators, { kind: "method", name: "findOne", static: false, private: false, access: { has: obj => "findOne" in obj, get: obj => obj.findOne }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _update_decorators, { kind: "method", name: "update", static: false, private: false, access: { has: obj => "update" in obj, get: obj => obj.update }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _remove_decorators, { kind: "method", name: "remove", static: false, private: false, access: { has: obj => "remove" in obj, get: obj => obj.remove }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            AssignmentController = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        assignmentService = __runInitializers(this, _instanceExtraInitializers);
        constructor(assignmentService) {
            this.assignmentService = assignmentService;
        }
        // Faculty: Create assignment
        create(req, dto) {
            return this.assignmentService.create(req.user.userId, dto);
        }
        // Faculty: View all assignments
        findAll(req) {
            return this.assignmentService.findAll(req.user.userId, req.user.role);
        }
        // Faculty: View one assignment
        findOne(req, id) {
            return this.assignmentService.findOne(req.user.userId, req.user.role, id);
        }
        // Faculty: Update assignment
        update(req, id, dto) {
            return this.assignmentService.update(req.user.userId, id, dto);
        }
        // Faculty: Delete assignment
        remove(req, id) {
            return this.assignmentService.remove(req.user.userId, id);
        }
    };
    return AssignmentController = _classThis;
})();
export { AssignmentController };
