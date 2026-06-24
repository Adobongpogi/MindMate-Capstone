// RequireAuth is kept for backward-compatibility.
// For new routes, prefer RequireAdmin or RequireTeacher.
// This component now delegates to RequireAdmin behavior.
import RequireAdmin from './RequireAdmin';
export default RequireAdmin;
