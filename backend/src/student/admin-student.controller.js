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
import { Controller, Get, Patch, UseGuards, } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { UpdateStudentDepartmentDto } from './dto/update-student-department.dto.js';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam, ApiBody, } from '@nestjs/swagger';
let AdminStudentController = (() => {
    let _classDecorators = [ApiTags('Student Management'), ApiBearerAuth('JWT-auth'), Controller('admin/students'), UseGuards(JwtAuthGuard, RolesGuard), Roles('Admin')];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _instanceExtraInitializers = [];
    let _findAll_decorators;
    let _findOne_decorators;
    let _updateDepartment_decorators;
    var AdminStudentController = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _findAll_decorators = [Get(), ApiOperation({
                    summary: 'View all students',
                    description: 'Allows an Admin to retrieve the list of all registered students.',
                }), ApiResponse({
                    status: 200,
                    description: 'Students retrieved successfully.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. A valid JWT token is required.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Admin access is required.',
                })];
            _findOne_decorators = [Get(':studentId'), ApiOperation({
                    summary: 'View one student',
                    description: 'Allows an Admin to retrieve a student using their student ID.',
                }), ApiParam({
                    name: 'studentId',
                    type: Number,
                    example: 1,
                    description: 'ID of the student.',
                }), ApiResponse({
                    status: 200,
                    description: 'Student retrieved successfully.',
                }), ApiResponse({
                    status: 404,
                    description: 'Student not found.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. A valid JWT token is required.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Admin access is required.',
                })];
            _updateDepartment_decorators = [Patch(':studentId/department'), ApiOperation({
                    summary: 'Change a student department',
                    description: 'Allows an Admin to assign a student to another existing department.',
                }), ApiParam({
                    name: 'studentId',
                    type: Number,
                    example: 1,
                    description: 'ID of the student whose department will be changed.',
                }), ApiBody({
                    type: UpdateStudentDepartmentDto,
                }), ApiResponse({
                    status: 200,
                    description: 'Student department updated successfully.',
                }), ApiResponse({
                    status: 400,
                    description: 'Invalid student ID or department ID.',
                }), ApiResponse({
                    status: 404,
                    description: 'Student or department not found.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. A valid JWT token is required.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Admin access is required.',
                })];
            __esDecorate(this, null, _findAll_decorators, { kind: "method", name: "findAll", static: false, private: false, access: { has: obj => "findAll" in obj, get: obj => obj.findAll }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _findOne_decorators, { kind: "method", name: "findOne", static: false, private: false, access: { has: obj => "findOne" in obj, get: obj => obj.findOne }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _updateDepartment_decorators, { kind: "method", name: "updateDepartment", static: false, private: false, access: { has: obj => "updateDepartment" in obj, get: obj => obj.updateDepartment }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            AdminStudentController = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        studentService = __runInitializers(this, _instanceExtraInitializers);
        constructor(studentService) {
            this.studentService = studentService;
        }
        // Admin: View all students
        findAll() {
            return this.studentService.findAll();
        }
        // Admin: View one student
        findOne(studentId) {
            return this.studentService.findOne(studentId);
        }
        // Admin: Change a student's department
        updateDepartment(studentId, dto) {
            return this.studentService.updateDepartment(studentId, dto.departmentId);
        }
    };
    return AdminStudentController = _classThis;
})();
export { AdminStudentController };
