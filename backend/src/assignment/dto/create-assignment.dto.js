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
import { IsInt, IsNotEmpty, IsString, IsOptional, IsDateString, IsNumber, Min, Max, MaxLength, IsIn, } from 'class-validator';
import { ApiProperty, ApiPropertyOptional, } from '@nestjs/swagger';
let CreateAssignmentDto = (() => {
    let _courseId_decorators;
    let _courseId_initializers = [];
    let _courseId_extraInitializers = [];
    let _title_decorators;
    let _title_initializers = [];
    let _title_extraInitializers = [];
    let _description_decorators;
    let _description_initializers = [];
    let _description_extraInitializers = [];
    let _dueDate_decorators;
    let _dueDate_initializers = [];
    let _dueDate_extraInitializers = [];
    let _courseWeightPercentage_decorators;
    let _courseWeightPercentage_initializers = [];
    let _courseWeightPercentage_extraInitializers = [];
    let _maxPoints_decorators;
    let _maxPoints_initializers = [];
    let _maxPoints_extraInitializers = [];
    let _status_decorators;
    let _status_initializers = [];
    let _status_extraInitializers = [];
    let _rubric_decorators;
    let _rubric_initializers = [];
    let _rubric_extraInitializers = [];
    let _instructions_decorators;
    let _instructions_initializers = [];
    let _instructions_extraInitializers = [];
    let _attachments_decorators;
    let _attachments_initializers = [];
    let _attachments_extraInitializers = [];
    return class CreateAssignmentDto {
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _courseId_decorators = [ApiProperty({
                    example: 2,
                    description: 'ID of the course where the assignment will be created.',
                    minimum: 1,
                }), IsInt(), Min(1)];
            _title_decorators = [ApiProperty({
                    example: 'Database Design Activity',
                    description: 'Title of the assignment.',
                    maxLength: 255,
                }), IsString(), IsNotEmpty(), MaxLength(255)];
            _description_decorators = [ApiPropertyOptional({
                    example: 'Create an ERD for a library management system.',
                    description: 'Optional instructions or description of the assignment.',
                }), IsOptional(), IsString()];
            _dueDate_decorators = [ApiProperty({
                    example: '2026-12-20T23:59:00+08:00',
                    description: 'Assignment deadline in ISO 8601 date-time format.',
                    format: 'date-time',
                }), IsDateString()];
            _courseWeightPercentage_decorators = [ApiPropertyOptional({
                    example: 30,
                    description: 'Percentage weight of this assignment in the course.',
                    minimum: 0,
                    maximum: 100,
                    required: false,
                }), IsOptional(), IsNumber(), Min(0), Max(100)];
            _maxPoints_decorators = [ApiPropertyOptional({ example: 100, minimum: 0 }), IsOptional(), IsNumber(), Min(0)];
            _status_decorators = [ApiPropertyOptional({ enum: ['draft', 'published'], default: 'published' }), IsOptional(), IsIn(['draft', 'published'])];
            _rubric_decorators = [ApiPropertyOptional(), IsOptional()];
            _instructions_decorators = [ApiPropertyOptional(), IsOptional()];
            _attachments_decorators = [ApiPropertyOptional(), IsOptional()];
            __esDecorate(null, null, _courseId_decorators, { kind: "field", name: "courseId", static: false, private: false, access: { has: obj => "courseId" in obj, get: obj => obj.courseId, set: (obj, value) => { obj.courseId = value; } }, metadata: _metadata }, _courseId_initializers, _courseId_extraInitializers);
            __esDecorate(null, null, _title_decorators, { kind: "field", name: "title", static: false, private: false, access: { has: obj => "title" in obj, get: obj => obj.title, set: (obj, value) => { obj.title = value; } }, metadata: _metadata }, _title_initializers, _title_extraInitializers);
            __esDecorate(null, null, _description_decorators, { kind: "field", name: "description", static: false, private: false, access: { has: obj => "description" in obj, get: obj => obj.description, set: (obj, value) => { obj.description = value; } }, metadata: _metadata }, _description_initializers, _description_extraInitializers);
            __esDecorate(null, null, _dueDate_decorators, { kind: "field", name: "dueDate", static: false, private: false, access: { has: obj => "dueDate" in obj, get: obj => obj.dueDate, set: (obj, value) => { obj.dueDate = value; } }, metadata: _metadata }, _dueDate_initializers, _dueDate_extraInitializers);
            __esDecorate(null, null, _courseWeightPercentage_decorators, { kind: "field", name: "courseWeightPercentage", static: false, private: false, access: { has: obj => "courseWeightPercentage" in obj, get: obj => obj.courseWeightPercentage, set: (obj, value) => { obj.courseWeightPercentage = value; } }, metadata: _metadata }, _courseWeightPercentage_initializers, _courseWeightPercentage_extraInitializers);
            __esDecorate(null, null, _maxPoints_decorators, { kind: "field", name: "maxPoints", static: false, private: false, access: { has: obj => "maxPoints" in obj, get: obj => obj.maxPoints, set: (obj, value) => { obj.maxPoints = value; } }, metadata: _metadata }, _maxPoints_initializers, _maxPoints_extraInitializers);
            __esDecorate(null, null, _status_decorators, { kind: "field", name: "status", static: false, private: false, access: { has: obj => "status" in obj, get: obj => obj.status, set: (obj, value) => { obj.status = value; } }, metadata: _metadata }, _status_initializers, _status_extraInitializers);
            __esDecorate(null, null, _rubric_decorators, { kind: "field", name: "rubric", static: false, private: false, access: { has: obj => "rubric" in obj, get: obj => obj.rubric, set: (obj, value) => { obj.rubric = value; } }, metadata: _metadata }, _rubric_initializers, _rubric_extraInitializers);
            __esDecorate(null, null, _instructions_decorators, { kind: "field", name: "instructions", static: false, private: false, access: { has: obj => "instructions" in obj, get: obj => obj.instructions, set: (obj, value) => { obj.instructions = value; } }, metadata: _metadata }, _instructions_initializers, _instructions_extraInitializers);
            __esDecorate(null, null, _attachments_decorators, { kind: "field", name: "attachments", static: false, private: false, access: { has: obj => "attachments" in obj, get: obj => obj.attachments, set: (obj, value) => { obj.attachments = value; } }, metadata: _metadata }, _attachments_initializers, _attachments_extraInitializers);
            if (_metadata) Object.defineProperty(this, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
        }
        courseId = __runInitializers(this, _courseId_initializers, void 0);
        title = (__runInitializers(this, _courseId_extraInitializers), __runInitializers(this, _title_initializers, void 0));
        description = (__runInitializers(this, _title_extraInitializers), __runInitializers(this, _description_initializers, void 0));
        dueDate = (__runInitializers(this, _description_extraInitializers), __runInitializers(this, _dueDate_initializers, void 0));
        courseWeightPercentage = (__runInitializers(this, _dueDate_extraInitializers), __runInitializers(this, _courseWeightPercentage_initializers, void 0));
        maxPoints = (__runInitializers(this, _courseWeightPercentage_extraInitializers), __runInitializers(this, _maxPoints_initializers, void 0));
        status = (__runInitializers(this, _maxPoints_extraInitializers), __runInitializers(this, _status_initializers, void 0));
        rubric = (__runInitializers(this, _status_extraInitializers), __runInitializers(this, _rubric_initializers, void 0));
        instructions = (__runInitializers(this, _rubric_extraInitializers), __runInitializers(this, _instructions_initializers, void 0));
        attachments = (__runInitializers(this, _instructions_extraInitializers), __runInitializers(this, _attachments_initializers, void 0));
        constructor() {
            __runInitializers(this, _attachments_extraInitializers);
        }
    };
})();
export { CreateAssignmentDto };
