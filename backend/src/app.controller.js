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
import { Controller, Get, UseGuards, } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, } from '@nestjs/swagger';
import { JwtAuthGuard } from './auth/jwt-auth.guard.js';
import { RolesGuard } from './auth/roles.guard.js';
import { Roles } from './auth/decorators/roles.decorator.js';
let AppController = (() => {
    let _classDecorators = [ApiTags('App'), Controller()];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _instanceExtraInitializers = [];
    let _health_decorators;
    let _getHello_decorators;
    let _adminOnly_decorators;
    let _facultyOnly_decorators;
    let _studentOnly_decorators;
    var AppController = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _health_decorators = [Get('health')];
            _getHello_decorators = [Get('test'), ApiOperation({
                    summary: 'Test API connection',
                    description: 'Public endpoint to check whether the Assignment and Grading Management System API is responding.',
                }), ApiResponse({
                    status: 200,
                    description: 'API is running successfully.',
                    schema: {
                        example: {
                            message: 'Welcome to the Assignment Grading System API!',
                        },
                    },
                })];
            _adminOnly_decorators = [UseGuards(JwtAuthGuard, RolesGuard), Roles('Admin'), Get('admin'), ApiBearerAuth('JWT-auth'), ApiOperation({
                    summary: 'Admin-only access test',
                    description: 'Protected endpoint accessible only to authenticated Admin users.',
                }), ApiResponse({
                    status: 200,
                    description: 'Admin access granted.',
                    schema: {
                        example: {
                            message: 'Welcome Admin!',
                        },
                    },
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. JWT token is missing or invalid.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Only Admin users can access this endpoint.',
                })];
            _facultyOnly_decorators = [UseGuards(JwtAuthGuard, RolesGuard), Get('faculty-only'), Roles('Faculty'), ApiBearerAuth('JWT-auth'), ApiOperation({
                    summary: 'Faculty-only access test',
                    description: 'Protected endpoint accessible only to authenticated Faculty users.',
                }), ApiResponse({
                    status: 200,
                    description: 'Faculty access granted.',
                    schema: {
                        example: {
                            message: 'Welcome Faculty!',
                        },
                    },
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. JWT token is missing or invalid.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Only Faculty users can access this endpoint.',
                })];
            _studentOnly_decorators = [UseGuards(JwtAuthGuard, RolesGuard), Roles('Student'), Get('student'), ApiBearerAuth('JWT-auth'), ApiOperation({
                    summary: 'Student-only access test',
                    description: 'Protected endpoint accessible only to authenticated Student users.',
                }), ApiResponse({
                    status: 200,
                    description: 'Student access granted.',
                    schema: {
                        example: {
                            message: 'Welcome Student!',
                        },
                    },
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. JWT token is missing or invalid.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Only Student users can access this endpoint.',
                })];
            __esDecorate(this, null, _health_decorators, { kind: "method", name: "health", static: false, private: false, access: { has: obj => "health" in obj, get: obj => obj.health }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _getHello_decorators, { kind: "method", name: "getHello", static: false, private: false, access: { has: obj => "getHello" in obj, get: obj => obj.getHello }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _adminOnly_decorators, { kind: "method", name: "adminOnly", static: false, private: false, access: { has: obj => "adminOnly" in obj, get: obj => obj.adminOnly }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _facultyOnly_decorators, { kind: "method", name: "facultyOnly", static: false, private: false, access: { has: obj => "facultyOnly" in obj, get: obj => obj.facultyOnly }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _studentOnly_decorators, { kind: "method", name: "studentOnly", static: false, private: false, access: { has: obj => "studentOnly" in obj, get: obj => obj.studentOnly }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            AppController = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        health() {
            return { ok: true, status: 'ok', service: 'turnly' };
        }
        // PUBLIC: Test API availability
        getHello() {
            return {
                message: 'Welcome to the Assignment Grading System API!',
            };
        }
        // ADMIN ONLY
        adminOnly() {
            return {
                message: 'Welcome Admin!',
            };
        }
        // FACULTY ONLY
        facultyOnly() {
            return {
                message: 'Welcome Faculty!',
            };
        }
        // STUDENT ONLY
        studentOnly() {
            return {
                message: 'Welcome Student!',
            };
        }
        constructor() {
            __runInitializers(this, _instanceExtraInitializers);
        }
    };
    return AppController = _classThis;
})();
export { AppController };
