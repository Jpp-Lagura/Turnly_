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
import { Controller, Get, Post, } from '@nestjs/common';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { ApiTags, ApiOperation, ApiResponse, ApiBody, } from '@nestjs/swagger';
let AuthController = (() => {
    let _classDecorators = [ApiTags('Authentication'), Controller('auth')];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _instanceExtraInitializers = [];
    let _findAvailableDepartments_decorators;
    let _register_decorators;
    let _login_decorators;
    var AuthController = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _findAvailableDepartments_decorators = [Get('departments'), ApiOperation({
                    summary: 'Get available departments',
                    description: 'Retrieves all departments available for student registration.',
                }), ApiResponse({
                    status: 200,
                    description: 'Departments retrieved successfully.',
                })];
            _register_decorators = [Post('register'), ApiOperation({
                    summary: 'Register a new student',
                    description: 'Creates a new student account and student profile.',
                }), ApiBody({ type: RegisterDto }), ApiResponse({
                    status: 201,
                    description: 'Student registered successfully.',
                }), ApiResponse({
                    status: 400,
                    description: 'Invalid registration information.',
                }), ApiResponse({
                    status: 409,
                    description: 'Email is already registered.',
                })];
            _login_decorators = [Post('login'), ApiOperation({
                    summary: 'Login to the system',
                    description: 'Authenticates a user and returns a JWT access token.',
                }), ApiBody({ type: LoginDto }), ApiResponse({
                    status: 200,
                    description: 'Login successful. Returns an access token.',
                }), ApiResponse({
                    status: 401,
                    description: 'Invalid email or password.',
                })];
            __esDecorate(this, null, _findAvailableDepartments_decorators, { kind: "method", name: "findAvailableDepartments", static: false, private: false, access: { has: obj => "findAvailableDepartments" in obj, get: obj => obj.findAvailableDepartments }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _register_decorators, { kind: "method", name: "register", static: false, private: false, access: { has: obj => "register" in obj, get: obj => obj.register }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _login_decorators, { kind: "method", name: "login", static: false, private: false, access: { has: obj => "login" in obj, get: obj => obj.login }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            AuthController = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        authService = __runInitializers(this, _instanceExtraInitializers);
        constructor(authService) {
            this.authService = authService;
        }
        // Public: View available departments
        findAvailableDepartments() {
            return this.authService.findAvailableDepartments();
        }
        // Public: Student registration
        register(dto) {
            return this.authService.register(dto);
        }
        // Public: User login
        login(dto) {
            return this.authService.login(dto);
        }
    };
    return AuthController = _classThis;
})();
export { AuthController };
