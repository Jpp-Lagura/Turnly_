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
import { IsInt, IsOptional, IsNumber, IsString, IsNotEmpty, MaxLength, Min, Max, } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
let UpdateRubricDto = (() => {
    let _courseOutcomeId_decorators;
    let _courseOutcomeId_initializers = [];
    let _courseOutcomeId_extraInitializers = [];
    let _criterionName_decorators;
    let _criterionName_initializers = [];
    let _criterionName_extraInitializers = [];
    let _description_decorators;
    let _description_initializers = [];
    let _description_extraInitializers = [];
    let _maxPoints_decorators;
    let _maxPoints_initializers = [];
    let _maxPoints_extraInitializers = [];
    let _weightPercentage_decorators;
    let _weightPercentage_initializers = [];
    let _weightPercentage_extraInitializers = [];
    return class UpdateRubricDto {
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _courseOutcomeId_decorators = [ApiPropertyOptional({
                    description: 'Updated Course Outcome ID associated with this rubric.',
                    example: 2,
                    minimum: 1,
                }), IsOptional(), IsInt(), Min(1)];
            _criterionName_decorators = [ApiPropertyOptional({
                    description: 'Updated name of the rubric criterion.',
                    example: 'Problem-Solving Skills',
                    maxLength: 150,
                }), IsOptional(), IsString(), IsNotEmpty(), MaxLength(150)];
            _description_decorators = [ApiPropertyOptional({
                    description: 'Updated description of the rubric criterion.',
                    example: 'Evaluates the ability to apply concepts to solve problems.',
                }), IsOptional(), IsString()];
            _maxPoints_decorators = [ApiPropertyOptional({
                    description: 'Updated maximum points for this criterion.',
                    example: 30,
                    minimum: 0.01,
                }), IsOptional(), IsNumber({ maxDecimalPlaces: 2 }), Min(0.01)];
            _weightPercentage_decorators = [ApiPropertyOptional({
                    description: 'Updated weight percentage for this criterion.',
                    example: 30,
                    minimum: 0.01,
                    maximum: 100,
                }), IsOptional(), IsNumber({ maxDecimalPlaces: 2 }), Min(0.01), Max(100)];
            __esDecorate(null, null, _courseOutcomeId_decorators, { kind: "field", name: "courseOutcomeId", static: false, private: false, access: { has: obj => "courseOutcomeId" in obj, get: obj => obj.courseOutcomeId, set: (obj, value) => { obj.courseOutcomeId = value; } }, metadata: _metadata }, _courseOutcomeId_initializers, _courseOutcomeId_extraInitializers);
            __esDecorate(null, null, _criterionName_decorators, { kind: "field", name: "criterionName", static: false, private: false, access: { has: obj => "criterionName" in obj, get: obj => obj.criterionName, set: (obj, value) => { obj.criterionName = value; } }, metadata: _metadata }, _criterionName_initializers, _criterionName_extraInitializers);
            __esDecorate(null, null, _description_decorators, { kind: "field", name: "description", static: false, private: false, access: { has: obj => "description" in obj, get: obj => obj.description, set: (obj, value) => { obj.description = value; } }, metadata: _metadata }, _description_initializers, _description_extraInitializers);
            __esDecorate(null, null, _maxPoints_decorators, { kind: "field", name: "maxPoints", static: false, private: false, access: { has: obj => "maxPoints" in obj, get: obj => obj.maxPoints, set: (obj, value) => { obj.maxPoints = value; } }, metadata: _metadata }, _maxPoints_initializers, _maxPoints_extraInitializers);
            __esDecorate(null, null, _weightPercentage_decorators, { kind: "field", name: "weightPercentage", static: false, private: false, access: { has: obj => "weightPercentage" in obj, get: obj => obj.weightPercentage, set: (obj, value) => { obj.weightPercentage = value; } }, metadata: _metadata }, _weightPercentage_initializers, _weightPercentage_extraInitializers);
            if (_metadata) Object.defineProperty(this, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
        }
        courseOutcomeId = __runInitializers(this, _courseOutcomeId_initializers, void 0);
        criterionName = (__runInitializers(this, _courseOutcomeId_extraInitializers), __runInitializers(this, _criterionName_initializers, void 0));
        description = (__runInitializers(this, _criterionName_extraInitializers), __runInitializers(this, _description_initializers, void 0));
        maxPoints = (__runInitializers(this, _description_extraInitializers), __runInitializers(this, _maxPoints_initializers, void 0));
        weightPercentage = (__runInitializers(this, _maxPoints_extraInitializers), __runInitializers(this, _weightPercentage_initializers, void 0));
        constructor() {
            __runInitializers(this, _weightPercentage_extraInitializers);
        }
    };
})();
export { UpdateRubricDto };
