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
import { IsOptional, IsString, IsNotEmpty, MaxLength, IsNumber, Min, Max, } from 'class-validator';
let UpdateCourseOutcomeDto = (() => {
    let _coCode_decorators;
    let _coCode_initializers = [];
    let _coCode_extraInitializers = [];
    let _description_decorators;
    let _description_initializers = [];
    let _description_extraInitializers = [];
    let _requiredAttainmentPercentage_decorators;
    let _requiredAttainmentPercentage_initializers = [];
    let _requiredAttainmentPercentage_extraInitializers = [];
    return class UpdateCourseOutcomeDto {
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _coCode_decorators = [IsOptional(), IsString(), IsNotEmpty(), MaxLength(10)];
            _description_decorators = [IsOptional(), IsString(), IsNotEmpty()];
            _requiredAttainmentPercentage_decorators = [IsOptional(), IsNumber({ maxDecimalPlaces: 2 }), Min(0), Max(100)];
            __esDecorate(null, null, _coCode_decorators, { kind: "field", name: "coCode", static: false, private: false, access: { has: obj => "coCode" in obj, get: obj => obj.coCode, set: (obj, value) => { obj.coCode = value; } }, metadata: _metadata }, _coCode_initializers, _coCode_extraInitializers);
            __esDecorate(null, null, _description_decorators, { kind: "field", name: "description", static: false, private: false, access: { has: obj => "description" in obj, get: obj => obj.description, set: (obj, value) => { obj.description = value; } }, metadata: _metadata }, _description_initializers, _description_extraInitializers);
            __esDecorate(null, null, _requiredAttainmentPercentage_decorators, { kind: "field", name: "requiredAttainmentPercentage", static: false, private: false, access: { has: obj => "requiredAttainmentPercentage" in obj, get: obj => obj.requiredAttainmentPercentage, set: (obj, value) => { obj.requiredAttainmentPercentage = value; } }, metadata: _metadata }, _requiredAttainmentPercentage_initializers, _requiredAttainmentPercentage_extraInitializers);
            if (_metadata) Object.defineProperty(this, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
        }
        coCode = __runInitializers(this, _coCode_initializers, void 0);
        description = (__runInitializers(this, _coCode_extraInitializers), __runInitializers(this, _description_initializers, void 0));
        requiredAttainmentPercentage = (__runInitializers(this, _description_extraInitializers), __runInitializers(this, _requiredAttainmentPercentage_initializers, void 0));
        constructor() {
            __runInitializers(this, _requiredAttainmentPercentage_extraInitializers);
        }
    };
})();
export { UpdateCourseOutcomeDto };
