/**
 * NACOSS FUOYE — New Year Designathon 2027
 * Final Call Broadcast Script — Submissions Close Tomorrow (Dec 27, 2026)
 *
 * Reads the "Registrations" sheet and sends a final-call reminder email to
 * eligible registrants who have NOT submitted yet, letting them know that the
 * submission portal closes TOMORROW (Sunday, December 27, 2026 at 11:59 PM).
 *
 * Key safeguards:
 *   1. Automatically skips anyone who has already submitted (checks the
 *      "Submissions" sheet by Registration ID or Email, or uses the optional
 *      `verifiedSubmittedIds` / `verifiedSubmittedEmails` override below).
 *   2. Only emails VALID registrants (skips INVALID_DEPARTMENT / NEEDS_CORRECTION).
 *   3. Deduplicates by email so duplicate rows never receive two emails.
 *   4. Tracks sent status in a dedicated "Final Call Status" column so nobody
 *      is emailed twice if you re-run the script.
 *   5. Uses unique function/constant names so it can live alongside
 *      `designathon-2027.gs`, `designathon-2027-broadcast.gs`, and
 *      `designathon-2027-reminder.gs` without name collisions.
 *
 * HOW TO USE (under nacossfuoye100@gmail.com):
 *   1. Open your Designathon Google Sheet -> Extensions -> Apps Script.
 *   2. Click "+" -> Script -> name it "FinalCall" and paste this file.
 *   3. Run `previewFinalCallBroadcast()` first (dry run — sends nothing) and
 *      verify the Execution Log.
 *   4. (Optional) Run `sendTestFinalCall()` to preview the email in your inbox.
 *   5. Run `sendFinalCallBroadcast()` to send the final call emails.
 *
 * @format
 */

const FINAL_CALL_CONFIG = {
	registrationsSheetName: "Registrations",
	submissionsSheetName: "Submissions",
	// Leave empty if this script is inside the Registrations Google Sheet.
	// If running as a standalone Apps Script, paste the Google Sheet ID here:
	spreadsheetId: "",
	replyTo: "nacossfuoye100@gmail.com",
	senderName: "NACOSS FUOYE Designathon",
	testRecipientEmail: "nacossfuoye100@gmail.com",
	submissionUrl: "https://nacossfuoye.vercel.app/events/designathon-2027#participate",
	competitionUrl: "https://nacossfuoye.vercel.app/events/designathon-2027",
	whatsappGroupUrl:
		"https://chat.whatsapp.com/EtfON4YWOiqIpyKpKy4bdt?s=sh&p=a&iam=2",
	closingDateLabel: "Tomorrow — Sunday, December 27, 2026 (11:59 PM)",
	votingDatesLabel: "December 28–30, 2026",
	winnerDateLabel: "December 31, 2026",
	// Set to false if you want to email everyone regardless of submission status
	skipAlreadySubmitted: true,
	// Set to false if you want to skip department/name validation checks
	onlyValidRegistrants: true,
	// Optional: Paste verified submitted IDs & emails from Supabase if your
	// "Submissions" Google Sheet tab has stale/deleted entries.
	// Leave both arrays empty [] to read automatically from the "Submissions" sheet.
	verifiedSubmittedIds: [],
	verifiedSubmittedEmails: [],
};

const FINAL_CALL_JAMB_REGEX = /^\d{8,12}[A-Z]{2}$/i;

function getFinalCallSpreadsheet_() {
	return FINAL_CALL_CONFIG.spreadsheetId
		? SpreadsheetApp.openById(FINAL_CALL_CONFIG.spreadsheetId)
		: SpreadsheetApp.getActiveSpreadsheet();
}

function getFinalCallRegistrationsSheet_() {
	const ss = getFinalCallSpreadsheet_();
	const sheet = ss.getSheetByName(FINAL_CALL_CONFIG.registrationsSheetName);
	if (!sheet) {
		throw new Error(
			`Sheet "${FINAL_CALL_CONFIG.registrationsSheetName}" not found.`,
		);
	}
	return sheet;
}

/**
 * Finds column indexes dynamically from row 1 headers so it works with both
 * Apps Script Sheet headers and exported Supabase CSV headers.
 */
function getFinalCallColumnMap_(headers) {
	const find = (names) =>
		headers.findIndex((h) =>
			names.includes(String(h || "").trim().toLowerCase()),
		);

	return {
		matric: find([
			"registration id (matric / jamb)",
			"matric_number",
			"matric number",
			"registration id",
		]),
		fullName: find(["full name", "full_name", "name"]),
		level: find(["level", "academic level"]),
		email: find(["email", "email address", "student email"]),
		finalCallStatus: find(["final call status", "final_call_status"]),
	};
}

/**
 * Builds Sets of already-submitted Registration IDs and Emails so we only
 * remind registrants who have not yet uploaded their design.
 */
function getFinalCallSubmittedLookup_() {
	const ids = new Set();
	const emails = new Set();

	if (!FINAL_CALL_CONFIG.skipAlreadySubmitted) {
		return { ids, emails, source: "disabled" };
	}

	const hasVerifiedList =
		(FINAL_CALL_CONFIG.verifiedSubmittedIds &&
			FINAL_CALL_CONFIG.verifiedSubmittedIds.length > 0) ||
		(FINAL_CALL_CONFIG.verifiedSubmittedEmails &&
			FINAL_CALL_CONFIG.verifiedSubmittedEmails.length > 0);

	if (hasVerifiedList) {
		for (const rawId of FINAL_CALL_CONFIG.verifiedSubmittedIds || []) {
			const id = String(rawId || "").trim().toUpperCase();
			if (id) ids.add(id);
		}
		for (const rawEmail of FINAL_CALL_CONFIG.verifiedSubmittedEmails || []) {
			const mail = String(rawEmail || "").trim().toLowerCase();
			if (mail) emails.add(mail);
		}
		return { ids, emails, source: "verifiedSubmittedIds/Emails override" };
	}

	const ss = getFinalCallSpreadsheet_();
	const subSheet = ss.getSheetByName(FINAL_CALL_CONFIG.submissionsSheetName);
	if (!subSheet) {
		return { ids, emails, source: "no Submissions sheet" };
	}

	const values = subSheet.getDataRange().getValues();
	if (values.length <= 1) {
		return { ids, emails, source: "empty Submissions sheet" };
	}

	const cols = getFinalCallColumnMap_(values[0]);
	for (let i = 1; i < values.length; i++) {
		const row = values[i];
		if (cols.matric >= 0) {
			const id = String(row[cols.matric] || "").trim().toUpperCase();
			if (id) ids.add(id);
		}
		if (cols.email >= 0) {
			const mail = String(row[cols.email] || "").trim().toLowerCase();
			if (mail) emails.add(mail);
		}
	}

	return {
		ids,
		emails,
		source: `"${FINAL_CALL_CONFIG.submissionsSheetName}" sheet`,
	};
}

/**
 * Matches the eligibility check from designathon-2027-broadcast.gs.
 */
function isValidFinalCallRegistrant_({ matricNumber, fullName, level }) {
	const matric = String(matricNumber || "").trim().toUpperCase();
	const name = String(fullName || "").trim();
	const lvl = String(level || "").trim();
	const is100Level = lvl.startsWith("100");
	const isJambReg = FINAL_CALL_JAMB_REGEX.test(matric);
	const isCscMatric = matric.startsWith("CSC");

	if (!isJambReg && !isCscMatric) {
		return { valid: false, reason: "INVALID_DEPARTMENT" };
	}

	const nameParts = name.split(/\s+/).filter(Boolean);
	if (nameParts.length < 2) {
		return { valid: false, reason: "NEEDS_CORRECTION (single name)" };
	}

	if (isJambReg && !is100Level) {
		return { valid: false, reason: "NEEDS_CORRECTION (JAMB on non-100L)" };
	}

	return { valid: true, reason: "" };
}

/**
 * STEP 1 (DRY RUN): Preview who will receive the final call email without sending anything.
 */
function previewFinalCallBroadcast() {
	const sheet = getFinalCallRegistrationsSheet_();
	const values = sheet.getDataRange().getValues();
	if (values.length <= 1) {
		Logger.log("No registrations found.");
		return;
	}

	const cols = getFinalCallColumnMap_(values[0]);
	const submitted = getFinalCallSubmittedLookup_();
	const seenEmails = new Set();
	const counts = {
		WILL_SEND: 0,
		ALREADY_SUBMITTED: 0,
		ALREADY_SENT: 0,
		DUPLICATE_EMAIL: 0,
		SKIPPED_INVALID: 0,
	};

	Logger.log(
		`Submitted lookup source: ${submitted.source} (${submitted.ids.size} IDs, ${submitted.emails.size} emails)`,
	);

	for (let i = 1; i < values.length; i++) {
		const row = values[i];
		const matricNumber = String(row[cols.matric] || "").trim().toUpperCase();
		const fullName = String(row[cols.fullName] || "").trim();
		const level = String(row[cols.level] || "").trim();
		const email = String(row[cols.email] || "").trim().toLowerCase();
		const prevStatus =
			cols.finalCallStatus >= 0
				? String(row[cols.finalCallStatus] || "").trim()
				: "";

		if (!email || !email.includes("@")) continue;

		if (prevStatus.startsWith("SENT:")) {
			counts.ALREADY_SENT++;
			Logger.log(
				`Row ${i + 1} | [SKIP: ALREADY_SENT] | ${matricNumber} | ${fullName} | ${email}`,
			);
			continue;
		}

		const matchedById = submitted.ids.has(matricNumber);
		const matchedByEmail = submitted.emails.has(email);
		if (matchedById || matchedByEmail) {
			counts.ALREADY_SUBMITTED++;
			const matchType =
				matchedById && matchedByEmail
					? "ID+Email"
					: matchedById
						? "ID"
						: "Email";
			Logger.log(
				`Row ${i + 1} | [SKIP: ALREADY_SUBMITTED (${matchType})] | ${matricNumber} | ${fullName} | ${email}`,
			);
			continue;
		}

		if (seenEmails.has(email)) {
			counts.DUPLICATE_EMAIL++;
			Logger.log(
				`Row ${i + 1} | [SKIP: DUPLICATE_EMAIL] | ${matricNumber} | ${fullName} | ${email}`,
			);
			continue;
		}

		if (FINAL_CALL_CONFIG.onlyValidRegistrants) {
			const check = isValidFinalCallRegistrant_({
				matricNumber,
				fullName,
				level,
			});
			if (!check.valid) {
				counts.SKIPPED_INVALID++;
				Logger.log(
					`Row ${i + 1} | [SKIP: ${check.reason}] | ${matricNumber} | ${fullName} | ${level} | ${email}`,
				);
				continue;
			}
		}

		seenEmails.add(email);
		counts.WILL_SEND++;
		Logger.log(
			`Row ${i + 1} | [WILL_SEND] | ${matricNumber} | ${fullName} | ${level} | ${email}`,
		);
	}

	Logger.log(
		`SUMMARY -> WILL_SEND: ${counts.WILL_SEND}, ALREADY_SUBMITTED: ${counts.ALREADY_SUBMITTED}, ALREADY_SENT: ${counts.ALREADY_SENT}, DUPLICATE_EMAIL: ${counts.DUPLICATE_EMAIL}, SKIPPED_INVALID: ${counts.SKIPPED_INVALID}`,
	);
}

/**
 * OPTIONAL: Send a single test final-call email to `FINAL_CALL_CONFIG.testRecipientEmail`
 * so you can verify the layout and links before emailing participants.
 */
function sendTestFinalCall() {
	sendFinalCallEmail_({
		email: FINAL_CALL_CONFIG.testRecipientEmail,
		fullName: "Test Participant",
		matricNumber: "CSC/2023/0001",
	});
	Logger.log(`Test final call sent to ${FINAL_CALL_CONFIG.testRecipientEmail}`);
}

/**
 * STEP 2: Send the final call email to all eligible registrants who have not
 * yet submitted and have not yet received this final call.
 */
function sendFinalCallBroadcast() {
	const sheet = getFinalCallRegistrationsSheet_();
	const values = sheet.getDataRange().getValues();
	if (values.length <= 1) return;

	const cols = getFinalCallColumnMap_(values[0]);
	const submitted = getFinalCallSubmittedLookup_();
	let statusColIndex = cols.finalCallStatus;

	// Create "Final Call Status" column automatically if missing
	if (statusColIndex === -1) {
		statusColIndex = values[0].length;
		sheet.getRange(1, statusColIndex + 1).setValue("Final Call Status");
	}

	let sentCount = 0;
	const emailedThisRun = new Set();

	for (let i = 1; i < values.length; i++) {
		const row = values[i];
		const matricNumber = String(row[cols.matric] || "").trim().toUpperCase();
		const fullName = String(row[cols.fullName] || "").trim();
		const level = String(row[cols.level] || "").trim();
		const email = String(row[cols.email] || "").trim().toLowerCase();
		const alreadySent = String(row[statusColIndex] || "").trim();

		if (!email || !email.includes("@")) continue;
		if (alreadySent.startsWith("SENT:")) continue;
		if (submitted.ids.has(matricNumber) || submitted.emails.has(email)) continue;
		if (emailedThisRun.has(email)) continue;

		if (FINAL_CALL_CONFIG.onlyValidRegistrants) {
			const check = isValidFinalCallRegistrant_({
				matricNumber,
				fullName,
				level,
			});
			if (!check.valid) continue;
		}

		try {
			sendFinalCallEmail_({ email, fullName, matricNumber });

			emailedThisRun.add(email);
			sheet
				.getRange(i + 1, statusColIndex + 1)
				.setValue(`SENT:FINAL_CALL (${new Date().toISOString().slice(0, 10)})`);
			sentCount++;
			Utilities.sleep(400); // Gentle pacing to avoid Gmail rate limits
		} catch (err) {
			Logger.log(`FAILED Row ${i + 1} (${email}): ${err}`);
			sheet.getRange(i + 1, statusColIndex + 1).setValue(`ERROR: ${err.message}`);
		}
	}

	Logger.log(`Final call broadcast complete. Emails sent: ${sentCount}`);
}

// =============================================================================
// EMAIL TEMPLATE
// =============================================================================

function sendFinalCallEmail_({ email, fullName, matricNumber }) {
	const subject =
		"Final Call: Submissions Close Tomorrow (Dec 27) — NACOSS FUOYE Designathon 2027";

	const plainBody =
		`Hello ${fullName},\n\n` +
		`This is your final reminder that submissions for the NACOSS FUOYE New Year Designathon 2027 close TOMORROW!\n\n` +
		`FINAL DEADLINE: ${FINAL_CALL_CONFIG.closingDateLabel}\n` +
		`No late entries will be accepted once the portal closes at 11:59 PM tomorrow.\n\n` +
		`Your Registered ID (use this exact ID when submitting): ${matricNumber}\n\n` +
		`FINAL CHECKLIST BEFORE YOU UPLOAD:\n` +
		`• Include all 3 official logos (NACOSS FUOYE, FUOYE, and The Binaries) — downloadable from the competition page.\n` +
		`• Format: PNG, JPEG, or JPG (any clear size, max 20 MB).\n` +
		`• Strictly 1 entry per registered participant.\n` +
		`• Upload early to avoid any last-minute network or file issues.\n\n` +
		`WHAT HAPPENS NEXT:\n` +
		`• Evaluation & Public Voting: ${FINAL_CALL_CONFIG.votingDatesLabel}\n` +
		`• Winner Announcement: ${FINAL_CALL_CONFIG.winnerDateLabel} (₦10,000 1st Place prize + Certificates for all valid participants)\n\n` +
		`Submit your design now (select "2. Submit Design"):\n${FINAL_CALL_CONFIG.submissionUrl}\n\n` +
		`Join the official WhatsApp group for updates:\n${FINAL_CALL_CONFIG.whatsappGroupUrl}\n\n` +
		`If you have already submitted your design, please disregard this message.\n\n` +
		`Best of luck,\nNACOSS FUOYE — Department of Computer Science`;

	const htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
         <div style="background: linear-gradient(135deg, #039133 0%, #026624 100%); padding: 28px 24px; text-align: center; color: #ffffff;">
            <p style="margin: 0 0 6px 0; font-size: 11px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: #dcfce7;">
               NACOSS FUOYE &bull; New Year Designathon 2027
            </p>
            <h1 style="margin: 0; font-size: 22px; font-weight: 700;">Final Call: Submissions Close Tomorrow!</h1>
         </div>
         <div style="padding: 28px 24px; color: #334155; line-height: 1.6; font-size: 14px;">
            <p style="margin-top: 0;">Hello <strong>${escapeFinalCallHtml_(fullName)}</strong>,</p>
            <p>This is your final reminder that the submission portal for the <strong>NACOSS FUOYE New Year Designathon 2027</strong> closes <strong>tomorrow</strong>! Don&apos;t miss your chance to win <strong>₦10,000</strong> and earn an official NACOSS FUOYE certificate.</p>

            <div style="background: #fef2f2; border-left: 3px solid #dc2626; padding: 14px 18px; border-radius: 6px; margin: 18px 0;">
               <p style="margin: 0 0 4px 0; font-size: 11px; font-weight: 700; text-transform: uppercase; color: #b91c1c;">
                  Final Submission Deadline
               </p>
               <p style="margin: 0; font-size: 17px; font-weight: 700; color: #7f1d1d;">
                  ${escapeFinalCallHtml_(FINAL_CALL_CONFIG.closingDateLabel)}
               </p>
               <p style="margin: 6px 0 0 0; font-size: 12px; color: #991b1b;">
                  The portal locks automatically at 11:59 PM tomorrow. Evaluation &amp; Public Voting begins ${escapeFinalCallHtml_(FINAL_CALL_CONFIG.votingDatesLabel)}.
               </p>
            </div>

            <div style="background: #f0fdf4; border-left: 3px solid #039133; padding: 14px 18px; border-radius: 6px; margin: 20px 0;">
               <p style="margin: 0 0 4px 0; font-size: 11px; font-weight: 700; text-transform: uppercase; color: #15803d;">
                  Your Registration ID (Use this to submit)
               </p>
               <p style="margin: 0; font-size: 19px; font-weight: 700; font-family: monospace; color: #052e16;">
                  ${escapeFinalCallHtml_(matricNumber)}
               </p>
            </div>

            <ul style="padding-left: 18px; margin: 16px 0; color: #475569;">
               <li>Include <strong>all 3 official logos</strong> (NACOSS FUOYE, FUOYE, and The Binaries) — downloadable from the competition page.</li>
               <li>Accepted formats: <strong>PNG, JPEG, or JPG</strong> (max <strong>20 MB</strong>).</li>
               <li>Strictly <strong>1 entry</strong> per registered student.</li>
               <li>Submit early today or tomorrow morning to avoid last-minute network issues.</li>
            </ul>

            <div style="text-align: center; margin: 24px 0;">
               <a href="${FINAL_CALL_CONFIG.submissionUrl}" target="_blank" style="display: inline-block; background: #039133; color: #ffffff; padding: 12px 22px; border-radius: 8px; font-weight: 600; text-decoration: none; margin: 4px;">
                  Submit Your Design Now &rarr;
               </a>
               <a href="${FINAL_CALL_CONFIG.whatsappGroupUrl}" target="_blank" style="display: inline-block; background: #0f172a; color: #ffffff; padding: 12px 22px; border-radius: 8px; font-weight: 600; text-decoration: none; margin: 4px;">
                  Join WhatsApp Group
               </a>
            </div>

            <p style="font-size: 12px; color: #64748b; margin-bottom: 0;">
               If you have already submitted your entry, please disregard this reminder.
            </p>

            <p style="margin-top: 24px; border-top: 1px solid #f1f5f9; padding-top: 16px; font-size: 12px; color: #94a3b8;">
               Best of luck,<br/>
               <strong>NACOSS FUOYE</strong> &bull; Department of Computer Science, FUOYE
            </p>
         </div>
      </div>
   `;

	MailApp.sendEmail({
		to: email,
		subject,
		body: plainBody,
		htmlBody,
		name: FINAL_CALL_CONFIG.senderName,
		replyTo: FINAL_CALL_CONFIG.replyTo,
	});
}

function escapeFinalCallHtml_(text) {
	if (text === null || text === undefined) return "";
	return String(text)
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#039;");
}
