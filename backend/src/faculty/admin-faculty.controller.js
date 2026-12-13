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
import { Controller, Post, Get, Patch, UseGuards, } from '@nestjs/common';
import { CreateFacultyDto } from './dto/create-faculty.dto.js';
import { UpdateFacultyDepartmentDto } from './dto/update-faculty-department.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam, ApiBody, } from '@nestjs/swagger';
let AdminFacultyController = (() => {
    let _classDecorators = [ApiTags('Faculty Management'), ApiBearerAuth('JWT-auth'), Controller('admin/faculty'), UseGuards(JwtAuthGuard, RolesGuard), Roles('Admin')];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _instanceExtraInitializers = [];
    let _create_decorators;
    let _findAll_decorators;
    let _findOne_decorators;
    let _updateDepartment_decorators;
    var AdminFacultyController = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _create_decorators = [Post(), ApiOperation({
                    summary: 'Create a faculty account',
                    description: 'Allows an Admin to create a Faculty user account and its faculty profile.',
                }), ApiBody({
                    type: CreateFacultyDto,
                }), ApiResponse({
                    status: 201,
                    description: 'Faculty account and profile created successfully.',
                }), ApiResponse({
                    status: 400,
                    description: 'Invalid faculty information or department ID.',
                }), ApiResponse({
                    status: 409,
                    description: 'Email address is already registered.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. A valid JWT token is required.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Admin access is required.',
                })];
            _findAll_decorators = [Get(), ApiOperation({
                    summary: 'View all faculty members',
                    description: 'Allows an Admin to retrieve all registered Faculty members.',
                }), ApiResponse({
                    status: 200,
                    description: 'Faculty members retrieved successfully.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. A valid JWT token is required.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Admin access is required.',
                })];
            _findOne_decorators = [Get(':facultyId'), ApiOperation({
                    summary: 'View one faculty member',
                    description: 'Allows an Admin to retrieve a Faculty member using their faculty ID.',
                }), ApiParam({
                    name: 'facultyId',
                    type: Number,
                    example: 1,
                    description: 'ID of the faculty member.',
                }), ApiResponse({
                    status: 200,
                    description: 'Faculty member retrieved successfully.',
                }), ApiResponse({
                    status: 404,
                    description: 'Faculty member not found.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. A valid JWT token is required.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Admin access is required.',
                })];
            _updateDepartment_decorators = [Patch(':facultyId/department'), ApiOperation({
                    summary: 'Change faculty department',
                    description: 'Allows an Admin to assign a Faculty member to another existing department.',
                }), ApiParam({
                    name: 'facultyId',
                    type: Number,
                    example: 1,
                    description: 'ID of the faculty member whose department will be changed.',
                }), ApiBody({
                    type: UpdateFacultyDepartmentDto,
                }), ApiResponse({
                    status: 200,
                    description: 'Faculty department updated successfully.',
                }), ApiResponse({
                    status: 400,
                    description: 'Invalid faculty ID or department ID.',
                }), ApiResponse({
                    status: 404,
                    description: 'Faculty member or department not found.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. A valid JWT token is required.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Admin access is required.',
                })];
            __esDecorate(this, null, _create_decorators, { kind: "method", name: "create", static: false, private: false, access: { has: obj => "create" in obj, get: obj => obj.create }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _findAll_decorators, { kind: "method", name: "findAll", static: false, private: false, access: { has: obj => "findAll" in obj, get: obj => obj.findAll }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _findOne_decorators, { kind: "method", name: "findOne", static: false, private: false, access: { has: obj => "findOne" in obj, get: obj => obj.findOne }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _updateDepartment_decorators, { kind: "method", name: "updateDepartment", static: false, private: false, access: { has: obj => "updateDepartment" in obj, get: obj => obj.updateDepartment }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            AdminFacultyController = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        facultyService = __runInitializers(this, _instanceExtraInitializers);
        constructor(facultyService) {
            this.facultyService = facultyService;
        }
        // Admin: Create Faculty account and profile
        create(dto) {
            return this.facultyService.create(dto);
        }
        // Admin: View all Faculty members
        findAll() {
            return this.facultyService.findAll();
        }
        // Admin: View one Faculty member
        findOne(facultyId) {
            return this.facultyService.findOne(facultyId);
        }
        // Admin: Change Faculty department
        updateDepartment(facultyId, dto) {
            return this.facultyService.updateDepartment(facultyId, dto.departmentId);
        }
    };
    return AdminFacultyController = _classThis;
})();
export { AdminFacultyController };
