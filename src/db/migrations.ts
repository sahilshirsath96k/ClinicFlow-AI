import fs from 'node:fs';
import path from 'node:path';
import type { Pool } from 'pg';
import { createSyntheticSeedDataset } from './seedData.js';

export async function runMigrations(pool: Pool): Promise<void> {
  const schemaPath = path.resolve(process.cwd(), 'src/db/schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');
  await pool.query(sql);
}

export async function seedDatabaseIfEmpty(pool: Pool): Promise<boolean> {
  const { rows } = await pool.query('SELECT COUNT(*)::int AS count FROM users');
  if (Number(rows[0]?.count ?? 0) > 0) {
    return false;
  }

  const seed = createSyntheticSeedDataset();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    for (const u of seed.users) {
      await client.query(
        `INSERT INTO users (id, full_name, email, password_hash, role, is_active, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (id) DO NOTHING`,
        [u.id, u.fullName, u.email, u.passwordHash, u.role, u.isActive, u.createdAt]
      );
    }

    for (const p of seed.patients) {
      await client.query(
        `INSERT INTO patients (id, user_id, phone, date_of_birth)
         VALUES ($1, $2, $3, $4) ON CONFLICT (id) DO NOTHING`,
        [p.id, p.userId, p.phone, p.dateOfBirth]
      );
    }

    for (const d of seed.doctors) {
      await client.query(
        `INSERT INTO doctors (id, user_id, specialization, qualification, experience, consultation_duration, is_active, bio, avatar_url)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (id) DO NOTHING`,
        [
          d.id,
          d.userId,
          d.specialization,
          d.qualification,
          d.experience,
          d.consultationDuration,
          d.isActive,
          d.bio,
          d.avatarUrl,
        ]
      );
    }

    for (const s of seed.slots) {
      await client.query(
        `INSERT INTO doctor_slots (id, doctor_id, start_time, end_time, status)
         VALUES ($1, $2, $3, $4, $5) ON CONFLICT (id) DO NOTHING`,
        [s.id, s.doctorId, s.startTime, s.endTime, s.status]
      );
    }

    for (const a of seed.appointments) {
      await client.query(
        `INSERT INTO appointments (id, patient_id, doctor_id, slot_id, status, created_at)
         VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (id) DO NOTHING`,
        [a.id, a.patientId, a.doctorId, a.slotId, a.status, a.createdAt]
      );
    }

    for (const sym of seed.symptoms) {
      await client.query(
        `INSERT INTO symptoms (
          id, patient_id, appointment_id, main_symptoms, description, duration, severity,
          associated_symptoms, medical_history, medications, additional_comments,
          red_flags, escalation_status, created_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13,$14) ON CONFLICT (id) DO NOTHING`,
        [
          sym.id,
          sym.patientId,
          sym.appointmentId,
          sym.mainSymptoms,
          sym.description,
          sym.duration,
          sym.severity,
          sym.associatedSymptoms,
          sym.medicalHistory,
          sym.medications,
          sym.additionalComments,
          JSON.stringify(sym.redFlags),
          sym.escalationStatus,
          sym.createdAt,
        ]
      );
    }

    for (const sum of seed.summaries) {
      await client.query(
        `INSERT INTO patient_summaries (id, appointment_id, summary_content, review_status, reviewed_by, reviewed_at, doctor_comments, created_at)
         VALUES ($1,$2,$3::jsonb,$4,$5,$6,$7,$8) ON CONFLICT (id) DO NOTHING`,
        [
          sum.id,
          sum.appointmentId,
          JSON.stringify(sum.summaryContent),
          sum.reviewStatus,
          sum.reviewedBy,
          sum.reviewedAt,
          sum.doctorComments,
          sum.createdAt,
        ]
      );
    }

    for (const n of seed.notes) {
      await client.query(
        `INSERT INTO consultation_notes (id, appointment_id, doctor_id, notes, created_at)
         VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING`,
        [n.id, n.appointmentId, n.doctorId, n.notes, n.createdAt]
      );
    }

    await client.query('COMMIT');
    return true;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
