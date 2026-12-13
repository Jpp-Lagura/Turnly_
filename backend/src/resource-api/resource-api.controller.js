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
import { BadRequestException, Controller, ConflictException, Delete, ForbiddenException, Get, NotFoundException, Patch, Post, UseGuards, } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { isEmail } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
let ResourceApiController = (() => {
    let _classDecorators = [Controller(), UseGuards(JwtAuthGuard, RolesGuard)];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _instanceExtraInitializers = [];
    let _users_decorators;
    let _createUser_decorators;
    let _updateUser_decorators;
    let _deleteUser_decorators;
    let _updatePassword_decorators;
    let _courses_decorators;
    let _createCourse_decorators;
    let _updateCourse_decorators;
    let _deleteCourse_decorators;
    let _students_decorators;
    let _createStudent_decorators;
    let _faculty_decorators;
    let _createFaculty_decorators;
    let _updateFaculty_decorators;
    var ResourceApiController = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _users_decorators = [Get('users'), Roles('Admin', 'Faculty')];
            _createUser_decorators = [Post('users'), Roles('Admin')];
            _updateUser_decorators = [Patch('users/:id')];
            _deleteUser_decorators = [Delete('users/:id'), Roles('Admin')];
            _updatePassword_decorators = [Patch('users/:id/password')];
            _courses_decorators = [Get('courses')];
            _createCourse_decorators = [Post('courses')];
            _updateCourse_decorators = [Patch('courses/:id')];
            _deleteCourse_decorators = [Delete('courses/:id'), Roles('Admin')];
            _students_decorators = [Get('students')];
            _createStudent_decorators = [Post('students'), Roles('Admin', 'Faculty')];
            _faculty_decorators = [Get('faculty')];
            _createFaculty_decorators = [Post('faculty'), Roles('Admin', 'Faculty')];
            _updateFaculty_decorators = [Patch('faculty/:id'), Roles('Admin')];
            __esDecorate(this, null, _users_decorators, { kind: "method", name: "users", static: false, private: false, access: { has: obj => "users" in obj, get: obj => obj.users }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _createUser_decorators, { kind: "method", name: "createUser", static: false, private: false, access: { has: obj => "createUser" in obj, get: obj => obj.createUser }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _updateUser_decorators, { kind: "method", name: "updateUser", static: false, private: false, access: { has: obj => "updateUser" in obj, get: obj => obj.updateUser }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _deleteUser_decorators, { kind: "method", name: "deleteUser", static: false, private: false, access: { has: obj => "deleteUser" in obj, get: obj => obj.deleteUser }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _updatePassword_decorators, { kind: "method", name: "updatePassword", static: false, private: false, access: { has: obj => "updatePassword" in obj, get: obj => obj.updatePassword }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _courses_decorators, { kind: "method", name: "courses", static: false, private: false, access: { has: obj => "courses" in obj, get: obj => obj.courses }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _createCourse_decorators, { kind: "method", name: "createCourse", static: false, private: false, access: { has: obj => "createCourse" in obj, get: obj => obj.createCourse }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _updateCourse_decorators, { kind: "method", name: "updateCourse", static: false, private: false, access: { has: obj => "updateCourse" in obj, get: obj => obj.updateCourse }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _deleteCourse_decorators, { kind: "method", name: "deleteCourse", static: false, private: false, access: { has: obj => "deleteCourse" in obj, get: obj => obj.deleteCourse }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _students_decorators, { kind: "method", name: "students", static: false, private: false, access: { has: obj => "students" in obj, get: obj => obj.students }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _createStudent_decorators, { kind: "method", name: "createStudent", static: false, private: false, access: { has: obj => "createStudent" in obj, get: obj => obj.createStudent }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _faculty_decorators, { kind: "method", name: "faculty", static: false, private: false, access: { has: obj => "faculty" in obj, get: obj => obj.faculty }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _createFaculty_decorators, { kind: "method", name: "createFaculty", static: false, private: false, access: { has: obj => "createFaculty" in obj, get: obj => obj.createFaculty }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _updateFaculty_decorators, { kind: "method", name: "updateFaculty", static: false, private: false, access: { has: obj => "updateFaculty" in obj, get: obj => obj.updateFaculty }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            ResourceApiController = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        prisma = __runInitializers(this, _instanceExtraInitializers);
        constructor(prisma) {
            this.prisma = prisma;
        }
        async users(req) {
            const where = req.user.role === 'Faculty'
                ? {
                    OR: [
                        { userId: req.user.userId },
                        {
                            student: {
                                enrollments: {
                                    some: {
                                        status: 'Active',
                                        course: { faculty: { userId: req.user.userId } },
                                    },
                                },
                            },
                        },
                    ],
                }
                : {};
            const users = await this.prisma.user.findMany({
                where,
                include: { student: { include: { department: true } }, faculty: { include: { department: true } } },
                orderBy: { userId: 'asc' },
            });
            return users.map((user) => ({
                id: user.userId,
                name: user.name ?? user.student?.name ?? user.faculty?.name ?? user.email,
                email: user.email,
                role: user.role === 'Faculty' ? 'instructor' : user.role.toLowerCase(),
                studentId: user.student?.studentNumber ?? '',
                department: user.student?.department.departmentName ?? user.faculty?.department.departmentName ?? '',
                status: user.status,
                createdAt: user.createdAt,
            }));
        }
        async createUser(body) {
            const email = this.emailValue(body.email);
            const name = this.nameValue(body.name);
            const password = this.requiredString(body.password, 'password');
            if (password.length < 8)
                throw new BadRequestException('Password must be at least 8 characters.');
            const role = this.roleValue(body.role);
            const status = this.statusValue(body.status ?? 'Active');
            const studentNumber = body.studentId == null || body.studentId === ''
                ? undefined
                : this.requiredString(body.studentId, 'studentId');
            if (await this.prisma.user.findUnique({ where: { email } })) {
                throw new ConflictException('Email is already registered.');
            }
            if (studentNumber &&
                (await this.prisma.student.findUnique({ where: { studentNumber } }))) {
                throw new ConflictException('Student ID is already registered.');
            }
            const departmentName = String(body.department ?? 'General').trim() || 'General';
            const department = await this.prisma.department.upsert({
                where: { departmentName },
                update: {},
                create: { departmentName },
            });
            const passwordHash = await bcrypt.hash(password, 10);
            const user = await this.prisma.$transaction(async (tx) => {
                const created = await tx.user.create({
                    data: {
                        email,
                        name,
                        passwordHash,
                        role,
                        status,
                    },
                });
                if (role === 'Student') {
                    await tx.student.create({
                        data: {
                            userId: created.userId,
                            name,
                            departmentId: department.departmentId,
                            studentNumber,
                        },
                    });
                }
                else if (role === 'Faculty') {
                    await tx.faculty.create({
                        data: { userId: created.userId, name, departmentId: department.departmentId },
                    });
                }
                return created;
            });
            return {
                id: user.userId,
                name,
                email,
                role: role === 'Faculty' ? 'instructor' : role.toLowerCase(),
                studentId: body.studentId ?? '',
                department: role === 'Faculty' ? departmentName : '',
                status: user.status,
                createdAt: user.createdAt,
            };
        }
        async updateUser(id, body, req) {
            if (req.user.role !== 'Admin' && req.user.userId !== id) {
                throw new ForbiddenException('You can only update your own account.');
            }
            if (body.role !== undefined && req.user.role !== 'Admin') {
                throw new ForbiddenException('Only administrators can change account roles.');
            }
            if (body.status !== undefined && req.user.role !== 'Admin') {
                throw new ForbiddenException('Only administrators can change account status.');
            }
            if (body.password !== undefined) {
                throw new BadRequestException('Use the password endpoint to change a password.');
            }
            const existing = await this.prisma.user.findUnique({
                where: { userId: id },
                include: { student: true, faculty: true },
            });
            if (!existing)
                throw new NotFoundException('User not found.');
            const name = body.name === undefined ? undefined : this.nameValue(body.name);
            const email = body.email === undefined
                ? undefined
                : this.emailValue(body.email);
            if (body.role !== undefined && id === req.user.userId && this.roleValue(body.role) !== existing.role) {
                throw new ForbiddenException('You cannot change your own account role.');
            }
            const role = body.role === undefined ? existing.role : this.roleValue(body.role);
            const status = body.status === undefined ? undefined : this.statusValue(body.status);
            const hasStudentNumber = Object.prototype.hasOwnProperty.call(body, 'studentId');
            const studentNumber = body.studentId == null || body.studentId === ''
                ? null
                : this.requiredString(body.studentId, 'studentId');
            if (email && email !== existing.email) {
                const emailOwner = await this.prisma.user.findUnique({ where: { email } });
                if (emailOwner)
                    throw new ConflictException('Email is already registered.');
            }
            if (role === 'Student' && studentNumber) {
                const studentNumberOwner = await this.prisma.student.findUnique({
                    where: { studentNumber },
                });
                if (studentNumberOwner &&
                    studentNumberOwner.studentId !== existing.student?.studentId) {
                    throw new ConflictException('Student ID is already registered.');
                }
            }
            const departmentName = typeof body.department === 'string' && body.department.trim()
                ? body.department.trim()
                : undefined;
            const user = await this.prisma.$transaction(async (tx) => {
                const needsStudentProfile = role === 'Student' && !existing.student;
                const needsFacultyProfile = role === 'Faculty' && !existing.faculty;
                const studentDepartment = role === 'Student' && (departmentName || needsStudentProfile)
                    ? await tx.department.upsert({
                        where: { departmentName: departmentName ?? 'General' },
                        update: {},
                        create: { departmentName: departmentName ?? 'General' },
                    })
                    : null;
                const facultyDepartment = role === 'Faculty' && (departmentName || needsFacultyProfile)
                    ? await tx.department.upsert({
                        where: { departmentName: departmentName ?? 'General' },
                        update: {},
                        create: { departmentName: departmentName ?? 'General' },
                    })
                    : null;
                const updated = await tx.user.update({
                    where: { userId: id },
                    data: {
                        name,
                        email,
                        role,
                        status,
                    },
                });
                if (existing.student) {
                    await tx.student.update({
                        where: { studentId: existing.student.studentId },
                        data: {
                            name,
                            studentNumber: role === 'Student' && hasStudentNumber ? studentNumber : undefined,
                            departmentId: studentDepartment?.departmentId,
                        },
                    });
                }
                else if (needsStudentProfile) {
                    const departmentId = studentDepartment?.departmentId;
                    if (departmentId === undefined) {
                        throw new BadRequestException('Student department could not be resolved.');
                    }
                    await tx.student.create({
                        data: {
                            userId: id,
                            name: name ?? existing.name ?? existing.email,
                            studentNumber: hasStudentNumber ? studentNumber : undefined,
                            departmentId,
                        },
                    });
                }
                if (existing.faculty) {
                    await tx.faculty.update({
                        where: { facultyId: existing.faculty.facultyId },
                        data: {
                            name,
                            departmentId: facultyDepartment?.departmentId,
                        },
                    });
                }
                else if (needsFacultyProfile) {
                    const departmentId = facultyDepartment?.departmentId;
                    if (departmentId === undefined) {
                        throw new BadRequestException('Faculty department could not be resolved.');
                    }
                    await tx.faculty.create({
                        data: {
                            userId: id,
                            name: name ?? existing.name ?? existing.email,
                            departmentId,
                        },
                    });
                }
                return tx.user.findUniqueOrThrow({
                    where: { userId: updated.userId },
                    include: {
                        student: { include: { department: true } },
                        faculty: { include: { department: true } },
                    },
                });
            });
            return {
                id: user.userId,
                name: user.name ?? user.student?.name ?? user.faculty?.name ?? user.email,
                email: user.email,
                role: user.role === 'Faculty' ? 'instructor' : user.role.toLowerCase(),
                studentId: user.student?.studentNumber ?? '',
                department: user.student?.department.departmentName ??
                    user.faculty?.department.departmentName ??
                    '',
                status: user.status,
            };
        }
        async deleteUser(id, req) {
            if (req.user.userId === id)
                throw new ForbiddenException('You cannot delete your own account.');
            const user = await this.prisma.user.findUnique({
                where: { userId: id },
                include: { student: true, faculty: true },
            });
            if (!user)
                throw new NotFoundException('User not found.');
            const [enrollments, submissions, courses, gradings] = await Promise.all([
                user.student
                    ? this.prisma.enrollment.count({ where: { studentId: user.student.studentId } })
                    : 0,
                user.student
                    ? this.prisma.submission.count({ where: { studentId: user.student.studentId } })
                    : 0,
                user.faculty
                    ? this.prisma.course.count({ where: { facultyId: user.faculty.facultyId } })
                    : 0,
                user.faculty
                    ? this.prisma.grading.count({ where: { facultyId: user.faculty.facultyId } })
                    : 0,
            ]);
            if (enrollments || submissions || courses || gradings) {
                throw new ConflictException('This account has academic records and cannot be deleted. Deactivate it instead.');
            }
            await this.prisma.$transaction(async (tx) => {
                await tx.userSettings.deleteMany({ where: { userId: id } });
                await tx.userSession.deleteMany({ where: { userId: id } });
                if (user.student) {
                    await tx.student.delete({ where: { studentId: user.student.studentId } });
                }
                if (user.faculty) {
                    await tx.faculty.delete({ where: { facultyId: user.faculty.facultyId } });
                }
                await tx.user.delete({ where: { userId: id } });
            });
            return { id };
        }
        async updatePassword(id, body, req) {
            if (req.user.role !== 'Admin' && req.user.userId !== id) {
                throw new ForbiddenException('You can only change your own password.');
            }
            const user = await this.prisma.user.findUnique({ where: { userId: id } });
            if (!user)
                throw new NotFoundException('User not found.');
            if (req.user.role !== 'Admin') {
                const currentPassword = this.requiredString(body.currentPassword, 'currentPassword');
                if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
                    throw new ForbiddenException('Current password is incorrect.');
                }
            }
            const newPassword = this.requiredString(body.newPassword, 'newPassword');
            if (newPassword.length < 8)
                throw new BadRequestException('Password must be at least 8 characters.');
            if (body.confirmPassword !== newPassword) {
                throw new BadRequestException('Password confirmation does not match.');
            }
            await this.prisma.user.update({
                where: { userId: id },
                data: { passwordHash: await bcrypt.hash(newPassword, 10) },
            });
            return { message: 'Password changed successfully.' };
        }
        async courses(req) {
            const where = req.user.role === 'Faculty'
                ? { faculty: { userId: req.user.userId } }
                : {};
            const courses = await this.prisma.course.findMany({
                where,
                include: {
                    enrollments: true,
                    courseOutcomes: { orderBy: { courseOutcomeId: 'asc' } },
                },
                orderBy: { courseId: 'asc' },
            });
            return courses.map((course) => ({
                ...course,
                id: course.courseId,
                name: course.title,
                outcomes: course.courseOutcomes.map((outcome) => outcome.description),
                enrollmentCode: course.enrollmentCode,
            }));
        }
        async createCourse(body, req) {
            if (!['Admin', 'Faculty'].includes(req.user.role)) {
                throw new ForbiddenException('Only administrators and faculty can create courses.');
            }
            const title = this.requiredString(body.name ?? body.title, 'name');
            const code = this.requiredString(body.code, 'code');
            const facultyId = req.user.role === 'Faculty'
                ? (await this.prisma.faculty.findUnique({ where: { userId: req.user.userId } }))?.facultyId
                : this.toInteger(body.facultyId, 'facultyId');
            if (!facultyId)
                throw new NotFoundException('Faculty profile not found.');
            const faculty = await this.prisma.faculty.findUnique({ where: { facultyId } });
            if (!faculty)
                throw new NotFoundException('Faculty profile not found.');
            const credits = body.credits === undefined
                ? undefined
                : this.toIntegerInRange(body.credits, 'credits', 1, 12);
            const schedule = this.optionalSchedule(body.schedule);
            const course = await this.prisma.course.create({
                data: {
                    facultyId,
                    title,
                    code,
                    description: typeof body.description === 'string' ? body.description : undefined,
                    semester: typeof body.semester === 'string' ? body.semester : undefined,
                    section: typeof body.section === 'string' ? body.section : undefined,
                    credits,
                    schedule,
                    enrollmentCode: typeof body.enrollmentCode === 'string' ? body.enrollmentCode : undefined,
                    icon: typeof body.icon === 'string' ? body.icon : undefined,
                    theme: typeof body.theme === 'string' ? body.theme : undefined,
                },
            });
            return { ...course, id: course.courseId, name: course.title };
        }
        async updateCourse(id, body, req) {
            const current = await this.prisma.course.findUnique({ where: { courseId: id } });
            if (!current)
                throw new NotFoundException('Course not found.');
            if (req.user.role === 'Faculty') {
                const faculty = await this.prisma.faculty.findUnique({ where: { userId: req.user.userId } });
                if (!faculty || faculty.facultyId !== current.facultyId)
                    throw new ForbiddenException('You can only update your own courses.');
            }
            else if (req.user.role !== 'Admin') {
                throw new ForbiddenException('Only administrators and faculty can update courses.');
            }
            const facultyId = req.user.role === 'Admin' && body.facultyId != null
                ? this.toInteger(body.facultyId, 'facultyId')
                : undefined;
            if (facultyId !== undefined) {
                const faculty = await this.prisma.faculty.findUnique({ where: { facultyId } });
                if (!faculty)
                    throw new NotFoundException('Faculty profile not found.');
            }
            const title = body.name === undefined && body.title === undefined
                ? undefined
                : this.requiredString(body.name ?? body.title, 'name');
            const course = await this.prisma.course.update({
                where: { courseId: id },
                data: {
                    title,
                    description: body.description === null
                        ? null
                        : typeof body.description === 'string'
                            ? body.description
                            : undefined,
                    semester: body.semester === null
                        ? null
                        : typeof body.semester === 'string'
                            ? body.semester
                            : undefined,
                    section: body.section === null
                        ? null
                        : typeof body.section === 'string'
                            ? body.section
                            : undefined,
                    credits: body.credits === undefined
                        ? undefined
                        : this.toIntegerInRange(body.credits, 'credits', 1, 12),
                    schedule: body.schedule === null || body.schedule === ''
                        ? null
                        : this.optionalSchedule(body.schedule),
                    enrollmentCode: typeof body.enrollmentCode === 'string' ? body.enrollmentCode : undefined,
                    archived: typeof body.archived === 'boolean' ? body.archived : undefined,
                    icon: typeof body.icon === 'string' ? body.icon : undefined,
                    theme: typeof body.theme === 'string' ? body.theme : undefined,
                    progress: body.progress === undefined
                        ? undefined
                        : this.toIntegerInRange(body.progress, 'progress', 0, 100),
                    facultyId,
                },
            });
            return { ...course, id: course.courseId, name: course.title };
        }
        async deleteCourse(id) {
            const course = await this.prisma.course.findUnique({ where: { courseId: id } });
            if (!course)
                throw new NotFoundException('Course not found.');
            const [enrollments, assignments, outcomes, performanceLevels] = await Promise.all([
                this.prisma.enrollment.count({ where: { courseId: id } }),
                this.prisma.assignment.count({ where: { courseId: id } }),
                this.prisma.courseOutcome.count({ where: { courseId: id } }),
                this.prisma.rubricPerformanceLevel.count({ where: { courseId: id } }),
            ]);
            if (enrollments || assignments || outcomes || performanceLevels) {
                throw new ConflictException('This course has related academic records and cannot be deleted. Archive it instead.');
            }
            await this.prisma.course.delete({ where: { courseId: id } });
            return { id };
        }
        async students(req) {
            if (!['Admin', 'Faculty', 'Student'].includes(req.user.role))
                throw new ForbiddenException();
            const where = req.user.role === 'Student'
                ? { userId: req.user.userId }
                : req.user.role === 'Faculty'
                    ? { enrollments: { some: { course: { faculty: { userId: req.user.userId } }, status: 'Active' } } }
                    : {};
            const rows = await this.prisma.student.findMany({ where, orderBy: { studentId: 'asc' } });
            return rows.map((row) => ({ id: row.studentId, userId: row.userId, name: row.name, studentId: row.studentNumber }));
        }
        async createStudent(body) {
            const userId = body.userId == null ? null : this.toInteger(body.userId, 'userId');
            if (userId != null) {
                const user = await this.prisma.user.findUnique({ where: { userId } });
                if (!user)
                    throw new NotFoundException('User account not found.');
                if (user.role !== 'Student') {
                    throw new BadRequestException('Student profiles must belong to student accounts.');
                }
                const existing = await this.prisma.student.findUnique({ where: { userId } });
                if (existing) {
                    return { id: existing.studentId, userId: existing.userId, name: existing.name };
                }
            }
            const studentNumber = body.studentId == null || body.studentId === ''
                ? undefined
                : this.requiredString(body.studentId, 'studentId');
            if (studentNumber &&
                (await this.prisma.student.findUnique({ where: { studentNumber } }))) {
                throw new ConflictException('Student ID is already registered.');
            }
            const departmentName = String(body.department ?? 'General').trim() || 'General';
            const department = await this.prisma.department.upsert({
                where: { departmentName },
                update: {},
                create: { departmentName },
            });
            const row = await this.prisma.student.create({
                data: {
                    userId,
                    name: this.requiredString(body.name, 'name'),
                    departmentId: department.departmentId,
                    studentNumber,
                },
            });
            return { id: row.studentId, userId: row.userId, name: row.name };
        }
        async faculty() {
            const rows = await this.prisma.faculty.findMany({
                include: { user: true, department: true },
                orderBy: { facultyId: 'asc' },
            });
            return rows.map((row) => ({
                id: row.facultyId,
                name: row.name,
                email: row.user.email,
                userId: row.userId,
                department: row.department.departmentName,
            }));
        }
        async createFaculty(body, req) {
            const email = body.email == null ? req.user.email : this.emailValue(body.email);
            const userId = body.userId == null
                ? (await this.prisma.user.findUnique({ where: { email } }))?.userId
                : this.toInteger(body.userId, 'userId');
            if (!userId)
                throw new NotFoundException('User account not found.');
            if (req.user.role !== 'Admin' && userId !== req.user.userId) {
                throw new ForbiddenException('You can only create your own faculty profile.');
            }
            const user = await this.prisma.user.findUnique({ where: { userId } });
            if (!user)
                throw new NotFoundException('User account not found.');
            if (user.role !== 'Faculty') {
                throw new BadRequestException('Faculty profiles must belong to instructor accounts.');
            }
            const existing = await this.prisma.faculty.findUnique({ where: { userId } });
            if (existing) {
                return {
                    id: existing.facultyId,
                    userId: existing.userId,
                    name: existing.name,
                    email,
                };
            }
            const departmentName = String(body.department ?? 'General').trim() || 'General';
            const department = await this.prisma.department.upsert({
                where: { departmentName },
                update: {},
                create: { departmentName },
            });
            const row = await this.prisma.faculty.create({
                data: {
                    userId,
                    name: this.requiredString(body.name, 'name'),
                    departmentId: department.departmentId,
                },
            });
            return { id: row.facultyId, userId: row.userId, name: row.name, email };
        }
        async updateFaculty(id, body) {
            const faculty = await this.prisma.faculty.findUnique({ where: { facultyId: id } });
            if (!faculty)
                throw new NotFoundException('Faculty profile not found.');
            const name = body.name === undefined ? undefined : this.nameValue(body.name);
            const email = body.email === undefined
                ? undefined
                : this.emailValue(body.email);
            const departmentName = body.department === undefined
                ? undefined
                : this.requiredString(body.department, 'department');
            return this.prisma.$transaction(async (tx) => {
                const department = departmentName
                    ? await tx.department.upsert({
                        where: { departmentName },
                        update: {},
                        create: { departmentName },
                    })
                    : null;
                const updated = await tx.faculty.update({
                    where: { facultyId: id },
                    data: {
                        name,
                        departmentId: department?.departmentId,
                    },
                });
                if (email) {
                    const existingEmail = await tx.user.findUnique({ where: { email } });
                    if (existingEmail && existingEmail.userId !== updated.userId) {
                        throw new ConflictException('Email is already registered.');
                    }
                }
                const user = email
                    ? await tx.user.update({
                        where: { userId: updated.userId },
                        data: { email },
                    })
                    : await tx.user.findUniqueOrThrow({ where: { userId: updated.userId } });
                return {
                    id,
                    userId: updated.userId,
                    name: updated.name,
                    email: user.email,
                };
            });
        }
        requiredString(value, field) {
            if (typeof value !== 'string' || !value.trim()) {
                throw new BadRequestException(`${field} is required.`);
            }
            return value.trim();
        }
        emailValue(value) {
            const email = this.requiredString(value, 'email').toLowerCase();
            if (email.length > 255 || !isEmail(email)) {
                throw new BadRequestException('email must be a valid email address of 255 characters or fewer.');
            }
            return email;
        }
        nameValue(value) {
            const name = this.requiredString(value, 'name');
            if (name.length > 255) {
                throw new BadRequestException('name must be 255 characters or fewer.');
            }
            return name;
        }
        toInteger(value, field) {
            const parsed = Number(value);
            if (!Number.isSafeInteger(parsed) || parsed < 1) {
                throw new BadRequestException(`${field} must be a positive integer.`);
            }
            return parsed;
        }
        toIntegerInRange(value, field, min, max) {
            const parsed = Number(value);
            if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) {
                throw new BadRequestException(`${field} must be an integer between ${min} and ${max}.`);
            }
            return parsed;
        }
        optionalSchedule(value) {
            if (value === undefined || value === null || value === '')
                return undefined;
            if (typeof value !== 'string' || value.length > 255) {
                throw new BadRequestException('schedule must be a string of 255 characters or fewer.');
            }
            return value.trim() || undefined;
        }
        statusValue(value) {
            if (value === 'Active' || value === 'Inactive')
                return value;
            throw new BadRequestException('status must be Active or Inactive.');
        }
        roleValue(value) {
            const role = String(value ?? 'student').toLowerCase();
            if (role === 'student')
                return 'Student';
            if (role === 'instructor' || role === 'faculty')
                return 'Faculty';
            if (role === 'admin')
                return 'Admin';
            throw new BadRequestException('Invalid user role.');
        }
    };
    return ResourceApiController = _classThis;
})();
export { ResourceApiController };
