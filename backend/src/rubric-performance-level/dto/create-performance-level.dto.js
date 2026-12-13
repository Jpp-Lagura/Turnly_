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
import { IsNumber, IsString, IsNotEmpty, MaxLength, Min, Max, } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
let CreatePerformanceLevelDto = (() => {
    let _levelName_decorators;
    let _levelName_initializers = [];
    let _levelName_extraInitializers = [];
    let _minimumPercentage_decorators;
    let _minimumPercentage_initializers = [];
    let _minimumPercentage_extraInitializers = [];
    let _maximumPercentage_decorators;
    let _maximumPercentage_initializers = [];
    let _maximumPercentage_extraInitializers = [];
    let _description_decorators;
    let _description_initializers = [];
    let _description_extraInitializers = [];
    return class CreatePerformanceLevelDto {
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _levelName_decorators = [ApiProperty({
                    description: 'Name of the performance level.',
                    example: 'Excellent',
                    maxLength: 50,
                }), IsString(), IsNotEmpty(), MaxLength(50)];
            _minimumPercentage_decorators = [ApiProperty({
                    description: 'Minimum percentage for this performance level.',
                    example: 90,
                    minimum: 0,
                    maximum: 100,
                }), IsNumber({ maxDecimalPlaces: 2 }), Min(0), Max(100)];
            _maximumPercentage_decorators = [ApiProperty({
                    description: 'Maximum percentage for this performance level.',
                    example: 100,
                    minimum: 0,
                    maximum: 100,
                }), IsNumber({ maxDecimalPlaces: 2 }), Min(0), Max(100)];
            _description_decorators = [ApiProperty({
                    description: 'Description of the performance level.',
                    example: 'The student demonstrates excellent performance.',
                }), IsString(), IsNotEmpty()];
            __esDecorate(null, null, _levelName_decorators, { kind: "field", name: "levelName", static: false, private: false, access: { has: obj => "levelName" in obj, get: obj => obj.levelName, set: (obj, value) => { obj.levelName = value; } }, metadata: _metadata }, _levelName_initializers, _levelName_extraInitializers);
            __esDecorate(null, null, _minimumPercentage_decorators, { kind: "field", name: "minimumPercentage", static: false, private: false, access: { has: obj => "minimumPercentage" in obj, get: obj => obj.minimumPercentage, set: (obj, value) => { obj.minimumPercentage = value; } }, metadata: _metadata }, _minimumPercentage_initializers, _minimumPercentage_extraInitializers);
            __esDecorate(null, null, _maximumPercentage_decorators, { kind: "field", name: "maximumPercentage", static: false, private: false, access: { has: obj => "maximumPercentage" in obj, get: obj => obj.maximumPercentage, set: (obj, value) => { obj.maximumPercentage = value; } }, metadata: _metadata }, _maximumPercentage_initializers, _maximumPercentage_extraInitializers);
            __esDecorate(null, null, _description_decorators, { kind: "field", name: "description", static: false, private: false, access: { has: obj => "description" in obj, get: obj => obj.description, set: (obj, value) => { obj.description = value; } }, metadata: _metadata }, _description_initializers, _description_extraInitializers);
            if (_metadata) Object.defineProperty(this, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
        }
        levelName = __runInitializers(this, _levelName_initializers, void 0);
        minimumPercentage = (__runInitializers(this, _levelName_extraInitializers), __runInitializers(this, _minimumPercentage_initializers, void 0));
        maximumPercentage = (__runInitializers(this, _minimumPercentage_extraInitializers), __runInitializers(this, _maximumPercentage_initializers, void 0));
        description = (__runInitializers(this, _maximumPercentage_extraInitializers), __runInitializers(this, _description_initializers, void 0));
        constructor() {
            __runInitializers(this, _description_extraInitializers);
        }
    };
})();
export { CreatePerformanceLevelDto };
