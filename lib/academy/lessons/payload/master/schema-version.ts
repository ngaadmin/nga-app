/** Payload shape version stored in academy_lesson_versions.payload. Bump on a shape change. */
export const MASTER_PAYLOAD_SCHEMA_VERSION = 1;

/**
 * Modules whose lessons are read from academy_lesson_versions.
 * Module 1 is in the live database, and production serves it from there.
 * Module 2 uses the same read. A project with no current Module 2 version
 * shows the lesson-unavailable screen. Do not add a later module here until
 * its published version is the lesson learners should play.
 */
export const ACADEMY_DB_LESSON_MODULES: readonly number[] = [1, 2];
