const path = require('path');
const fs = require('fs');

function publicStudent(student) {
  return {
    id: student.id,
    studentId: student.student_id,
    name: student.name,
    email: student.email,
    branch: student.branch,
    year: student.year,
    status: student.status,
    registeredAt: student.registered_at
  };
}

function publicAdmin(admin) {
  return {
    id: admin.id,
    adminId: admin.admin_id,
    name: admin.name,
    email: admin.email,
    role: 'admin'
  };
}

function ensureUploadDirectory(uploadDir) {
  fs.mkdirSync(path.resolve(uploadDir), { recursive: true });
}

module.exports = { publicStudent, publicAdmin, ensureUploadDirectory };
