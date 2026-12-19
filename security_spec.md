# FaceMark Security Specification (Phase 0)

## 1. Data Invariants
1. **PII Isolation (`users/{userId}`)**: Email addresses and role profiles can only be read by the owning authenticated user (`request.auth.uid == userId`) or a verified admin (`isAdmin()`). Unauthenticated users and peer students cannot read or list profiles.
2. **No Self-Assigned Privilege Escalation**: On `users/{userId}` creation, non-admin users may only create documents with `role == 'student'` and `enrollmentStatus == 'not_enrolled'`. Users cannot modify `role`, `userId`, or `createdAt`.
3. **Biometric Privacy (`enrollments/{userId}`)**: Only bounded 128-dimension numeric arrays (`descriptor.size() == 128`, element `[0]` is `number`) with `consentGiven == true` may be stored. Students can submit/update only their own `pending` enrollment and can delete their own descriptor vector. Only verified admins may transition `status` to `approved` or `rejected`.
4. **Live Session Authority (`sessions/{sessionId}`)**: Only verified teachers/admins can create sessions linked to an existing class (`exists(/databases/$(database)/documents/classes/$(classId))`). Once `status == 'ended'`, non-admins cannot reopen or mutate the session (terminal state locking).
5. **Attendance Record Integrity (`attendanceRecords/{recordId}`)**: Students can only create records for themselves (`studentId == request.auth.uid`) against an existing active session. Only the session's teacher or an admin can manually override `status` / `method`.
6. **Temporal Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time`.
7. **ID Poisoning Guard**: Every single-document operation enforces `isValidId()` (`^[a-zA-Z0-9_\\-]+$`, length `<= 128`).

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Privilege Escalation on Signup**: `{ userId: "alice", role: "admin", email: "alice@uni.edu" }`
2. **Shadow Field Injection on Profile Update**: `{ name: "Alice", isVerified: true, updatedAt: serverTimestamp() }`
3. **Cross-User Profile Read**: Alice calling `getDoc(doc(db, 'users', 'bob'))`
4. **Unverified Admin Email Spoof**: `{ email: "n94242987@gmail.com", email_verified: false }` trying to read `/users`
5. **Blanket User List Scraping**: Non-admin running `getDocs(collection(db, 'users'))`
6. **Self-Approved Face Enrollment**: Student writing `{ status: "approved", consentGiven: true }` to `/enrollments/{uid}`
7. **Oversized Descriptor Array (DoW)**: Student writing `descriptor: new Array(5000).fill(0.1)` to `/enrollments/{uid}`
8. **Missing Consent Flag**: Student writing `{ consentGiven: false }` to `/enrollments/{uid}`
9. **Spoofed Student Attendance**: Bob creating an attendance record with `studentId: "alice"`
10. **Closed Session Check-In**: Student creating attendance referencing an `ended` session
11. **Mutating Ended Session**: Teacher updating `currentToken` on a session with `status == 'ended'`
12. **Client-Forged Timestamp**: Writing `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`
