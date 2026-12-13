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
import { IsArray, IsInt, IsNumber, IsOptional, IsString, Min, ValidateNested, ArrayMinSize, } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
let RubricScoreInputDto = (() => {
    let _rubricId_decorators;
    let _rubricId_initializers = [];
    let _rubricId_extraInitializers = [];
    let _pointsAwarded_decorators;
    let _pointsAwarded_initializers = [];
    let _pointsAwarded_extraInitializers = [];
    return class RubricScoreInputDto {
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _rubricId_decorators = [ApiProperty({
                    description: 'ID of the rubric criterion being graded.',
                    example: 1,
                    minimum: 1,
                }), IsInt(), Min(1)];
            _pointsAwarded_decorators = [ApiProperty({
                    description: 'Points awarded for this rubric criterion.',
                    example: 18,
                    minimum: 0,
                }), IsNumber(), Min(0)];
            __esDecorate(null, null, _rubricId_decorators, { kind: "field", name: "rubricId", static: false, private: false, access: { has: obj => "rubricId" in obj, get: obj => obj.rubricId, set: (obj, value) => { obj.rubricId = value; } }, metadata: _metadata }, _rubricId_initializers, _rubricId_extraInitializers);
            __esDecorate(null, null, _pointsAwarded_decorators, { kind: "field", name: "pointsAwarded", static: false, private: false, access: { has: obj => "pointsAwarded" in obj, get: obj => obj.pointsAwarded, set: (obj, value) => { obj.pointsAwarded = value; } }, metadata: _metadata }, _pointsAwarded_initializers, _pointsAwarded_extraInitializers);
            if (_metadata) Object.defineProperty(this, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
        }
        rubricId = __runInitializers(this, _rubricId_initializers, void 0);
        pointsAwarded = (__runInitializers(this, _rubricId_extraInitializers), __runInitializers(this, _pointsAwarded_initializers, void 0));
        constructor() {
            __runInitializers(this, _pointsAwarded_extraInitializers);
        }
    };
})();
export { RubricScoreInputDto };
let CreateGradingDto = (() => {
    let _scores_decorators;
    let _scores_initializers = [];
    let _scores_extraInitializers = [];
    let _remarks_decorators;
    let _remarks_initializers = [];
    let _remarks_extraInitializers = [];
    let _feedback_decorators;
    let _feedback_initializers = [];
    let _feedback_extraInitializers = [];
    return class CreateGradingDto {
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _scores_decorators = [ApiProperty({
                    description: 'List of rubric scores for the student submission.',
                    type: [RubricScoreInputDto],
                    example: [
                        {
                            rubricId: 1,
                            pointsAwarded: 18,
                        },
                        {
                            rubricId: 2,
                            pointsAwarded: 15,
                        },
                    ],
                }), IsArray(), ArrayMinSize(1), ValidateNested({ each: true }), Type(() => RubricScoreInputDto)];
            _remarks_decorators = [ApiPropertyOptional({
                    description: 'Additional remarks about the grading.',
                    example: 'Good understanding of the topic.',
                }), IsOptional(), IsString()];
            _feedback_decorators = [ApiPropertyOptional({
                    description: 'Feedback provided to the student.',
                    example: 'Improve your explanation of the database relationships.',
                }), IsOptional(), IsString()];
            __esDecorate(null, null, _scores_decorators, { kind: "field", name: "scores", static: false, private: false, access: { has: obj => "scores" in obj, get: obj => obj.scores, set: (obj, value) => { obj.scores = value; } }, metadata: _metadata }, _scores_initializers, _scores_extraInitializers);
            __esDecorate(null, null, _remarks_decorators, { kind: "field", name: "remarks", static: false, private: false, access: { has: obj => "remarks" in obj, get: obj => obj.remarks, set: (obj, value) => { obj.remarks = value; } }, metadata: _metadata }, _remarks_initializers, _remarks_extraInitializers);
            __esDecorate(null, null, _feedback_decorators, { kind: "field", name: "feedback", static: false, private: false, access: { has: obj => "feedback" in obj, get: obj => obj.feedback, set: (obj, value) => { obj.feedback = value; } }, metadata: _metadata }, _feedback_initializers, _feedback_extraInitializers);
            if (_metadata) Object.defineProperty(this, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
        }
        scores = __runInitializers(this, _scores_initializers, void 0);
        remarks = (__runInitializers(this, _scores_extraInitializers), __runInitializers(this, _remarks_initializers, void 0));
        feedback = (__runInitializers(this, _remarks_extraInitializers), __runInitializers(this, _feedback_initializers, void 0));
        constructor() {
            __runInitializers(this, _feedback_extraInitializers);
        }
    };
})();
export { CreateGradingDto };
