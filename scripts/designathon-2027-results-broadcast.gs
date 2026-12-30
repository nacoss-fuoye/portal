/**
 * NACOSS FUOYE — New Year Designathon 2027
 * Final Results & Certificate Notice Broadcast Script (Apps Script Editor)
 *
 * Handles all 3 participant groups cleanly:
 *   1. RANKED_PARTICIPANT  (17 approved entries in "Submissions")
 *        -> Sends their exact Rank, Entry ID, Score Summary, Certificate notice,
 *           and (for 1st Place) instructions to message the Software Director
 *           regarding their ₦10,000 cash prize.
 *   2. REJECTED_SUBMISSION (entries in "Submissions" marked rejected / unapproved)
 *        -> Politely notifies them that their entry was not approved and will
 *           not receive a certificate, while encouraging future participation.
 *   3. DID_NOT_SUBMIT      (valid registrants in "Registrations" with no submission)
 *        -> Thanks them for registering, links to the results gallery, and notes
 *           that no certificate will be issued since no design was submitted.
 *
 * IMPORTANT:
 *   For accurate Entry IDs (`NYD-XX`) and `status` (`rejected` vs approved),
 *   paste/import your latest Supabase `designathon_submissions` CSV into the
 *   "Submissions" tab (or a dedicated tab and update `submissionsSheetName`).
 *
 * HOW TO USE (under nacossfuoye100@gmail.com):
 *   1. Open your Designathon Google Sheet -> Extensions -> Apps Script.
 *   2. Click "+" -> Script -> name it "ResultsBroadcast" and paste this file.
 *   3. Run `previewResultsBroadcast()` first (dry run — sends nothing).
 *   4. (Optional) Run `sendTestResultsEmails()` to preview templates in your inbox.
 *   5. Run `sendRankedParticipantEmails()` and `sendNoCertificateEmails()`
 *      (or `sendAllResultsBroadcast()` to send everything in one run).
 *
 * @format
 */

const RESULTS_CONFIG = {
	registrationsSheetName: "Registrations",
	submissionsSheetName: "Submissions",
	// Leave empty if this script is inside the Designathon Google Sheet.
	spreadsheetId: "",
	replyTo: "nacossfuoye100@gmail.com",
	senderName: "NACOSS FUOYE Designathon",
	testRecipientEmail: "nacossfuoye100@gmail.com",
	galleryUrl: "https://nacossfuoye.vercel.app/events/designathon-2027/gallery",
	whatsappChannelUrl: "https://whatsapp.com/channel/0029VaikWEcGOj9fZKC4sK2N",
	// Update title/WhatsApp number here if another officer handles prize disbursement:
	prizeContactTitle: "Software Director",
	prizeContactWhatsapp: "2348114855342",
	totalRankedEntries: 17,
	// Only send "did not submit" emails to valid CSC / 100L JAMB registrants
	onlyValidNonSubmitters: true,
};

const RESULTS_JAMB_REGEX = /^\d{8,12}[A-Z]{2}$/i;

/**
 * Official calibrated final standings keyed by Entry ID (`NYD-XX`).
 * Any submission NOT in this map (or with status === "rejected") is treated
 * as REJECTED_SUBMISSION and will not receive a ranked/certificate email.
 */
const RESULTS_BY_ENTRY_CODE = {
	"NYD-14": {
		rank: 1,
		judgeWeighted: 75.2,
		publicWeighted: 0.22,
		publicVotes: 8,
		totalScore: 75.42,
		award: "1st Place",
		specialRecognition: null,
	},
	"NYD-19": {
		rank: 2,
		judgeWeighted: 74.0,
		publicWeighted: 0.63,
		publicVotes: 23,
		totalScore: 74.63,
		award: "2nd Place",
		specialRecognition: null,
	},
	"NYD-09": {
		rank: 3,
		judgeWeighted: 70.4,
		publicWeighted: 2.87,
		publicVotes: 104,
		totalScore: 73.27,
		award: "3rd Place",
		specialRecognition: null,
	},
	"NYD-15": {
		rank: 4,
		judgeWeighted: 71.6,
		publicWeighted: 0.17,
		publicVotes: 6,
		totalScore: 71.77,
		award: null,
		specialRecognition: null,
	},
	"NYD-05": {
		rank: 5,
		judgeWeighted: 65.2,
		publicWeighted: 0.28,
		publicVotes: 10,
		totalScore: 65.48,
		award: null,
		specialRecognition: "Next Rated",
	},
	"NYD-16": {
		rank: 6,
		judgeWeighted: 62.0,
		publicWeighted: 2.37,
		publicVotes: 86,
		totalScore: 64.37,
		award: null,
		specialRecognition: "Best 100 Level Design",
	},
	"NYD-08": {
		rank: 7,
		judgeWeighted: 60.2,
		publicWeighted: 0.74,
		publicVotes: 27,
		totalScore: 60.94,
		award: null,
		specialRecognition: null,
	},
	"NYD-07": {
		rank: 8,
		judgeWeighted: 54.4,
		publicWeighted: 0.44,
		publicVotes: 16,
		totalScore: 54.84,
		award: null,
		specialRecognition: "Best Use of AI",
	},
	"NYD-13": {
		rank: 9,
		judgeWeighted: 49.2,
		publicWeighted: 3.37,
		publicVotes: 122,
		totalScore: 52.57,
		award: null,
		specialRecognition: null,
	},
	"NYD-10": {
		rank: 10,
		judgeWeighted: 50.4,
		publicWeighted: 1.66,
		publicVotes: 60,
		totalScore: 52.06,
		award: null,
		specialRecognition: null,
	},
	"NYD-03": {
		rank: 11,
		judgeWeighted: 45.0,
		publicWeighted: 3.92,
		publicVotes: 142,
		totalScore: 48.92,
		award: null,
		specialRecognition: null,
	},
	"NYD-11": {
		rank: 12,
		judgeWeighted: 44.0,
		publicWeighted: 0.58,
		publicVotes: 21,
		totalScore: 44.58,
		award: null,
		specialRecognition: null,
	},
	"NYD-18": {
		rank: 13,
		judgeWeighted: 41.6,
		publicWeighted: 0.5,
		publicVotes: 18,
		totalScore: 42.1,
		award: null,
		specialRecognition: null,
	},
	"NYD-01": {
		rank: 14,
		judgeWeighted: 40.6,
		publicWeighted: 0.69,
		publicVotes: 25,
		totalScore: 41.29,
		award: null,
		specialRecognition: null,
	},
	"NYD-17": {
		rank: 15,
		judgeWeighted: 37.6,
		publicWeighted: 1.43,
		publicVotes: 52,
		totalScore: 39.03,
		award: null,
		specialRecognition: null,
	},
	"NYD-04": {
		rank: 16,
		judgeWeighted: 36.0,
		publicWeighted: 0.11,
		publicVotes: 4,
		totalScore: 36.11,
		award: null,
		specialRecognition: null,
	},
	"NYD-06": {
		rank: 17,
		judgeWeighted: 29.0,
		publicWeighted: 0.03,
		publicVotes: 1,
		totalScore: 29.03,
		award: null,
		specialRecognition: null,
	},
};

function getResultsSpreadsheet_() {
	return RESULTS_CONFIG.spreadsheetId
		? SpreadsheetApp.openById(RESULTS_CONFIG.spreadsheetId)
		: SpreadsheetApp.getActiveSpreadsheet();
}

function getResultsSheet_(name) {
	const ss = getResultsSpreadsheet_();
	const sheet = ss.getSheetByName(name);
	if (!sheet) {
		throw new Error(`Sheet "${name}" not found.`);
	}
	return sheet;
}

function getResultsColumnMap_(headers) {
	const find = (names) =>
		headers.findIndex((h) =>
			names.includes(String(h || "").trim().toLowerCase()),
		);

	return {
		entryCode: find(["entry_code", "entry code", "entry id"]),
		matric: find([
			"registration id (matric / jamb)",
			"matric_number",
			"matric number",
			"reference_code",
			"registration id",
		]),
		fullName: find(["full name", "full_name", "name"]),
		level: find(["level", "academic level"]),
		email: find(["email", "email address", "student email"]),
		status: find(["status", "submission status"]),
		broadcastStatus: find(["results broadcast status", "results_broadcast_status"]),
	};
}

function isValidResultsRegistrant_({ matricNumber, fullName, level }) {
	const matric = String(matricNumber || "").trim().toUpperCase();
	const name = String(fullName || "").trim();
	const lvl = String(level || "").trim();
	const is100Level = lvl.startsWith("100");
	const isJambReg = RESULTS_JAMB_REGEX.test(matric);
	const isCscMatric = matric.startsWith("CSC");

	if (!isJambReg && !isCscMatric) return false;
	if (name.split(/\s+/).filter(Boolean).length < 2) return false;
	if (isJambReg && !is100Level) return false;
	return true;
}

function formatOrdinal_(n) {
	const s = ["th", "st", "nd", "rd"];
	const v = n % 100;
	return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

function ensureStatusColumn_(sheet, headers, existingIndex) {
	if (existingIndex >= 0) return existingIndex;
	const newIndex = headers.length;
	sheet.getRange(1, newIndex + 1).setValue("Results Broadcast Status");
	return newIndex;
}

/**
 * STEP 1 (DRY RUN): Preview exact classification across Submissions & Registrations.
 */
function previewResultsBroadcast() {
	const subSheet = getResultsSheet_(RESULTS_CONFIG.submissionsSheetName);
	const subValues = subSheet.getDataRange().getValues();
	const subCols = getResultsColumnMap_(subValues[0] || []);

	if (subCols.entryCode === -1) {
		Logger.log(
			'WARNING: "entry_code" column not found in Submissions sheet. Please paste your Supabase `designathon_submissions` export into the Submissions sheet so NYD-XX codes match!',
		);
	}

	const submittedIds = new Set();
	const submittedEmails = new Set();
	const counts = {
		RANKED: 0,
		REJECTED: 0,
		DID_NOT_SUBMIT: 0,
		ALREADY_SENT: 0,
		SKIPPED_INVALID_REG: 0,
	};

	Logger.log("=== SUBMISSIONS SHEET ===");
	for (let i = 1; i < subValues.length; i++) {
		const row = subValues[i];
		const entryCode =
			subCols.entryCode >= 0
				? String(row[subCols.entryCode] || "").trim().toUpperCase()
				: "";
		const matric =
			subCols.matric >= 0
				? String(row[subCols.matric] || "").trim().toUpperCase()
				: "";
		const fullName =
			subCols.fullName >= 0 ? String(row[subCols.fullName] || "").trim() : "";
		const email =
			subCols.email >= 0
				? String(row[subCols.email] || "").trim().toLowerCase()
				: "";
		const subStatus =
			subCols.status >= 0
				? String(row[subCols.status] || "").trim().toLowerCase()
				: "";
		const prevSent =
			subCols.broadcastStatus >= 0
				? String(row[subCols.broadcastStatus] || "").trim()
				: "";

		if (!email || !email.includes("@")) continue;
		if (matric) submittedIds.add(matric);
		submittedEmails.add(email);

		if (prevSent.startsWith("SENT:")) {
			counts.ALREADY_SENT++;
			Logger.log(`Sub Row ${i + 1} | [ALREADY_SENT] | ${entryCode} | ${fullName} | ${email}`);
			continue;
		}

		const result = RESULTS_BY_ENTRY_CODE[entryCode];
		if (!result || subStatus === "rejected") {
			counts.REJECTED++;
			Logger.log(
				`Sub Row ${i + 1} | [REJECTED -> NO CERT] | ${entryCode || "(no code)"} | ${fullName} | ${email} | status=${subStatus || "unranked"}`,
			);
		} else {
			counts.RANKED++;
			Logger.log(
				`Sub Row ${i + 1} | [RANK #${result.rank}${result.award ? " " + result.award : ""}${result.specialRecognition ? " " + result.specialRecognition : ""}] | ${entryCode} | ${fullName} | ${email} | Total=${result.totalScore.toFixed(2)}`,
			);
		}
	}

	Logger.log("=== REGISTRATIONS SHEET (NON-SUBMITTERS) ===");
	const regSheet = getResultsSheet_(RESULTS_CONFIG.registrationsSheetName);
	const regValues = regSheet.getDataRange().getValues();
	const regCols = getResultsColumnMap_(regValues[0] || []);
	const seenRegEmails = new Set();

	for (let i = 1; i < regValues.length; i++) {
		const row = regValues[i];
		const matric =
			regCols.matric >= 0
				? String(row[regCols.matric] || "").trim().toUpperCase()
				: "";
		const fullName =
			regCols.fullName >= 0 ? String(row[regCols.fullName] || "").trim() : "";
		const level =
			regCols.level >= 0 ? String(row[regCols.level] || "").trim() : "";
		const email =
			regCols.email >= 0
				? String(row[regCols.email] || "").trim().toLowerCase()
				: "";
		const prevSent =
			regCols.broadcastStatus >= 0
				? String(row[regCols.broadcastStatus] || "").trim()
				: "";

		if (!email || !email.includes("@")) continue;
		if (submittedIds.has(matric) || submittedEmails.has(email)) continue;
		if (seenRegEmails.has(email)) continue;

		if (prevSent.startsWith("SENT:")) {
			counts.ALREADY_SENT++;
			continue;
		}

		if (
			RESULTS_CONFIG.onlyValidNonSubmitters &&
			!isValidResultsRegistrant_({ matricNumber: matric, fullName, level })
		) {
			counts.SKIPPED_INVALID_REG++;
			continue;
		}

		seenRegEmails.add(email);
		counts.DID_NOT_SUBMIT++;
		Logger.log(`Reg Row ${i + 1} | [DID_NOT_SUBMIT -> NO CERT] | ${matric} | ${fullName} | ${email}`);
	}

	Logger.log(
		`SUMMARY -> RANKED: ${counts.RANKED}, REJECTED: ${counts.REJECTED}, DID_NOT_SUBMIT: ${counts.DID_NOT_SUBMIT}, ALREADY_SENT: ${counts.ALREADY_SENT}, SKIPPED_INVALID_REG: ${counts.SKIPPED_INVALID_REG}`,
	);
}

/**
 * OPTIONAL: Sends sample preview emails (Winner, Regular Ranked, Rejected, Non-Submitter)
 * to `RESULTS_CONFIG.testRecipientEmail`.
 */
function sendTestResultsEmails() {
	sendRankedResultEmail_({
		email: RESULTS_CONFIG.testRecipientEmail,
		fullName: "Test Winner",
		entryCode: "NYD-14",
		result: RESULTS_BY_ENTRY_CODE["NYD-14"],
	});
	Utilities.sleep(300);
	sendRankedResultEmail_({
		email: RESULTS_CONFIG.testRecipientEmail,
		fullName: "Test Special Recognition",
		entryCode: "NYD-05",
		result: RESULTS_BY_ENTRY_CODE["NYD-05"],
	});
	Utilities.sleep(300);
	sendNoCertificateEmail_({
		email: RESULTS_CONFIG.testRecipientEmail,
		fullName: "Test Non-Submitter",
		reason: "no_submission",
	});
	Logger.log(`Test emails sent to ${RESULTS_CONFIG.testRecipientEmail}`);
}

/**
 * STEP 2A: Send results + certificate emails ONLY to the 17 ranked participants.
 */
function sendRankedParticipantEmails() {
	runSubmissionsBroadcast_({ sendRanked: true, sendRejected: false });
}

/**
 * STEP 2B: Send polite "no certificate" notices to rejected submissions + non-submitters.
 */
function sendNoCertificateEmails() {
	runSubmissionsBroadcast_({ sendRanked: false, sendRejected: true });
	runNonSubmittersBroadcast_();
}

/**
 * STEP 2C: Send ALL results broadcast emails (ranked + rejected + non-submitters).
 */
function sendAllResultsBroadcast() {
	runSubmissionsBroadcast_({ sendRanked: true, sendRejected: true });
	runNonSubmittersBroadcast_();
}

function runSubmissionsBroadcast_({ sendRanked, sendRejected }) {
	const sheet = getResultsSheet_(RESULTS_CONFIG.submissionsSheetName);
	const values = sheet.getDataRange().getValues();
	if (values.length <= 1) return;

	const cols = getResultsColumnMap_(values[0]);
	if (cols.entryCode === -1) {
		throw new Error(
			'Column "entry_code" is required in the Submissions sheet before sending results.',
		);
	}

	const statusColIndex = ensureStatusColumn_(sheet, values[0], cols.broadcastStatus);
	let sentCount = 0;

	for (let i = 1; i < values.length; i++) {
		const row = values[i];
		const entryCode = String(row[cols.entryCode] || "").trim().toUpperCase();
		const fullName = String(row[cols.fullName] || "").trim();
		const email = String(row[cols.email] || "").trim().toLowerCase();
		const subStatus =
			cols.status >= 0 ? String(row[cols.status] || "").trim().toLowerCase() : "";
		const alreadySent = String(row[statusColIndex] || "").trim();

		if (!email || !email.includes("@")) continue;
		if (alreadySent.startsWith("SENT:")) continue;

		const result = RESULTS_BY_ENTRY_CODE[entryCode];
		const isRejected = !result || subStatus === "rejected";

		if (isRejected && !sendRejected) continue;
		if (!isRejected && !sendRanked) continue;

		try {
			if (isRejected) {
				sendNoCertificateEmail_({ email, fullName, reason: "rejected" });
				sheet
					.getRange(i + 1, statusColIndex + 1)
					.setValue(`SENT:REJECTED (${new Date().toISOString().slice(0, 10)})`);
			} else {
				sendRankedResultEmail_({ email, fullName, entryCode, result });
				sheet
					.getRange(i + 1, statusColIndex + 1)
					.setValue(`SENT:RANK_${result.rank} (${new Date().toISOString().slice(0, 10)})`);
			}
			sentCount++;
			Utilities.sleep(400);
		} catch (err) {
			Logger.log(`FAILED Submissions Row ${i + 1} (${email}): ${err}`);
			sheet.getRange(i + 1, statusColIndex + 1).setValue(`ERROR: ${err.message}`);
		}
	}

	Logger.log(`Submissions broadcast complete. Emails sent: ${sentCount}`);
}

function runNonSubmittersBroadcast_() {
	const subSheet = getResultsSheet_(RESULTS_CONFIG.submissionsSheetName);
	const subValues = subSheet.getDataRange().getValues();
	const subCols = getResultsColumnMap_(subValues[0] || []);

	const submittedIds = new Set();
	const submittedEmails = new Set();
	for (let i = 1; i < subValues.length; i++) {
		const row = subValues[i];
		if (subCols.matric >= 0) {
			const id = String(row[subCols.matric] || "").trim().toUpperCase();
			if (id) submittedIds.add(id);
		}
		if (subCols.email >= 0) {
			const mail = String(row[subCols.email] || "").trim().toLowerCase();
			if (mail) submittedEmails.add(mail);
		}
	}

	const regSheet = getResultsSheet_(RESULTS_CONFIG.registrationsSheetName);
	const regValues = regSheet.getDataRange().getValues();
	if (regValues.length <= 1) return;

	const regCols = getResultsColumnMap_(regValues[0]);
	const statusColIndex = ensureStatusColumn_(
		regSheet,
		regValues[0],
		regCols.broadcastStatus,
	);

	let sentCount = 0;
	const emailedThisRun = new Set();

	for (let i = 1; i < regValues.length; i++) {
		const row = regValues[i];
		const matric = String(row[regCols.matric] || "").trim().toUpperCase();
		const fullName = String(row[regCols.fullName] || "").trim();
		const level = String(row[regCols.level] || "").trim();
		const email = String(row[regCols.email] || "").trim().toLowerCase();
		const alreadySent = String(row[statusColIndex] || "").trim();

		if (!email || !email.includes("@")) continue;
		if (alreadySent.startsWith("SENT:")) continue;
		if (submittedIds.has(matric) || submittedEmails.has(email)) continue;
		if (emailedThisRun.has(email)) continue;

		if (
			RESULTS_CONFIG.onlyValidNonSubmitters &&
			!isValidResultsRegistrant_({ matricNumber: matric, fullName, level })
		) {
			continue;
		}

		try {
			sendNoCertificateEmail_({ email, fullName, reason: "no_submission" });
			emailedThisRun.add(email);
			regSheet
				.getRange(i + 1, statusColIndex + 1)
				.setValue(`SENT:NO_SUBMISSION (${new Date().toISOString().slice(0, 10)})`);
			sentCount++;
			Utilities.sleep(400);
		} catch (err) {
			Logger.log(`FAILED Registrations Row ${i + 1} (${email}): ${err}`);
			regSheet.getRange(i + 1, statusColIndex + 1).setValue(`ERROR: ${err.message}`);
		}
	}

	Logger.log(`Non-submitters broadcast complete. Emails sent: ${sentCount}`);
}

// =============================================================================
// EMAIL TEMPLATES
// =============================================================================

function sendRankedResultEmail_({ email, fullName, entryCode, result }) {
	const ordinalRank = formatOrdinal_(result.rank);
	const isFirstPlace = result.rank === 1;
	const isTopThree = result.rank <= 3;

	const titleTag = result.award
		? `${result.award} Winner!`
		: result.specialRecognition
			? `${ordinalRank} Place — ${result.specialRecognition}!`
			: `You Placed ${ordinalRank} Out of ${RESULTS_CONFIG.totalRankedEntries}!`;

	const subject = isFirstPlace
		? `Congratulations! 1st Place Winner (${entryCode}) — NACOSS FUOYE Designathon 2027`
		: result.award || result.specialRecognition
			? `Congratulations! ${result.award || result.specialRecognition} (${entryCode}) — Designathon 2027`
			: `Your Final Rank (${ordinalRank} Place) — NACOSS FUOYE Designathon 2027`;

	const certificateLabel = isTopThree
		? "Certificate of Excellence"
		: result.specialRecognition
			? `Certificate of Recognition (${result.specialRecognition}) & Participation`
			: "Certificate of Participation";

	const prizeWaText = encodeURIComponent(
		`Hello ${RESULTS_CONFIG.prizeContactTitle}, I am ${fullName} (${entryCode}), 1st Place winner of the NACOSS FUOYE New Year Designathon 2027. Reaching out for the next steps regarding my prize.`,
	);
	const prizeWaLink = `https://wa.me/${RESULTS_CONFIG.prizeContactWhatsapp}?text=${prizeWaText}`;

	const prizePlain = isFirstPlace
		? `\nCLAIMING YOUR ₦10,000 CASH PRIZE:\nPlease message the ${RESULTS_CONFIG.prizeContactTitle} on WhatsApp for the next guide on receiving your prize:\n${prizeWaLink}\n`
		: "";

	const prizeHtml = isFirstPlace
		? `
            <div style="background: #fffbeb; border-left: 3px solid #d97706; padding: 16px 18px; border-radius: 6px; margin: 20px 0;">
               <p style="margin: 0 0 6px 0; font-size: 11px; font-weight: 700; text-transform: uppercase; color: #b45309;">
                  Claim Your ₦10,000 Cash Prize
               </p>
               <p style="margin: 0 0 12px 0; font-size: 13px; color: #78350f;">
                  As our <strong>1st Place Winner</strong>, please message the <strong>${escapeResultsHtml_(RESULTS_CONFIG.prizeContactTitle)}</strong> on WhatsApp for the next guide on receiving your cash prize and official New Year feature.
               </p>
               <a href="${prizeWaLink}" target="_blank" style="display: inline-block; background: #b45309; color: #ffffff; padding: 10px 18px; border-radius: 8px; font-weight: 600; font-size: 13px; text-decoration: none;">
                  Message ${escapeResultsHtml_(RESULTS_CONFIG.prizeContactTitle)} on WhatsApp &rarr;
               </a>
            </div>
         `
		: "";

	const specialLinePlain = result.specialRecognition
		? `• Special Recognition: ${result.specialRecognition}\n`
		: "";

	const specialLineHtml = result.specialRecognition
		? `<p style="margin: 6px 0 0 0; font-size: 13px; font-weight: 700; color: #047857;">Special Recognition: ${escapeResultsHtml_(result.specialRecognition)}</p>`
		: "";

	const plainBody =
		`Hello ${fullName},\n\n` +
		`Thank you for participating in the NACOSS FUOYE New Year Designathon 2027! Official results have now been published.\n\n` +
		`YOUR OFFICIAL RESULT:\n` +
		`• Entry ID: ${entryCode}\n` +
		`• Final Position: ${ordinalRank} out of ${RESULTS_CONFIG.totalRankedEntries}${result.award ? ` (${result.award})` : ""}\n` +
		`${specialLinePlain}` +
		`• Judges Score (80%): ${result.judgeWeighted.toFixed(2)}\n` +
		`• Public Voting (20%): ${result.publicWeighted.toFixed(2)} (${result.publicVotes} votes)\n` +
		`• Final Total Score: ${result.totalScore.toFixed(2)}\n` +
		`${prizePlain}\n` +
		`YOUR CERTIFICATE:\n` +
		`Your official NACOSS FUOYE ${certificateLabel} is being prepared and will be ready soon. We will notify you as soon as it is ready for download.\n\n` +
		`View the full ranked showcase here:\n${RESULTS_CONFIG.galleryUrl}\n\n` +
		`Thank you once again for showcasing your creativity, and we look forward to seeing you in our upcoming NACOSS FUOYE hackathons!\n\n` +
		`Warm regards,\nNACOSS FUOYE — Department of Computer Science`;

	const htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
         <div style="background: linear-gradient(135deg, #039133 0%, #026624 100%); padding: 28px 24px; text-align: center; color: #ffffff;">
            <p style="margin: 0 0 6px 0; font-size: 11px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: #dcfce7;">
               NACOSS FUOYE &bull; New Year Designathon 2027
            </p>
            <h1 style="margin: 0; font-size: 22px; font-weight: 700;">${escapeResultsHtml_(titleTag)}</h1>
         </div>
         <div style="padding: 28px 24px; color: #334155; line-height: 1.6; font-size: 14px;">
            <p style="margin-top: 0;">Hello <strong>${escapeResultsHtml_(fullName)}</strong>,</p>
            <p>Thank you for participating in the <strong>NACOSS FUOYE New Year Designathon 2027</strong>! Judging and public voting have concluded, and the official results are now live.</p>

            <div style="background: #f0fdf4; border-left: 3px solid #039133; padding: 16px 18px; border-radius: 6px; margin: 20px 0;">
               <p style="margin: 0 0 4px 0; font-size: 11px; font-weight: 700; text-transform: uppercase; color: #15803d;">
                  Your Official Standing (${escapeResultsHtml_(entryCode)})
               </p>
               <p style="margin: 0; font-size: 21px; font-weight: 800; color: #052e16;">
                  ${escapeResultsHtml_(ordinalRank)} Place <span style="font-size: 13px; font-weight: 500; color: #166534;">out of ${RESULTS_CONFIG.totalRankedEntries}</span>
               </p>
               ${specialLineHtml}
               <p style="margin: 10px 0 0 0; font-size: 12px; color: #166534;">
                  Judges (80%): <strong>${result.judgeWeighted.toFixed(2)}</strong> &bull;
                  Public (20%): <strong>${result.publicWeighted.toFixed(2)}</strong> (${result.publicVotes} votes) &bull;
                  Total: <strong>${result.totalScore.toFixed(2)}</strong>
               </p>
            </div>

            ${prizeHtml}

            <p><strong>Your Certificate:</strong> Your official NACOSS FUOYE <strong>${escapeResultsHtml_(certificateLabel)}</strong> is being prepared and will be ready soon. We will share an update once certificates are available.</p>

            <div style="text-align: center; margin: 24px 0;">
               <a href="${RESULTS_CONFIG.galleryUrl}" target="_blank" style="display: inline-block; background: #039133; color: #ffffff; padding: 12px 22px; border-radius: 8px; font-weight: 600; text-decoration: none; margin: 4px;">
                  View Official Ranked Gallery &rarr;
               </a>
               <a href="${RESULTS_CONFIG.whatsappChannelUrl}" target="_blank" style="display: inline-block; background: #0f172a; color: #ffffff; padding: 12px 22px; border-radius: 8px; font-weight: 600; text-decoration: none; margin: 4px;">
                  Follow WhatsApp Channel
               </a>
            </div>

            <p style="font-size: 13px; color: #475569;">Thank you for showcasing your talent and being part of our departmental tech community. We look forward to seeing you in our upcoming NACOSS FUOYE hackathons!</p>

            <p style="margin-top: 24px; border-top: 1px solid #f1f5f9; padding-top: 16px; font-size: 12px; color: #94a3b8;">
               Warm regards,<br/>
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
		name: RESULTS_CONFIG.senderName,
		replyTo: RESULTS_CONFIG.replyTo,
	});
}

function sendNoCertificateEmail_({ email, fullName, reason }) {
	const isRejected = reason === "rejected";
	const subject = "Designathon 2027 Concluded — Participation & Certificate Update";

	const reasonPlain = isRejected
		? "Unfortunately, your submitted entry did not pass final approval/eligibility review for the official showcase, so it was not included in the final rankings and will not be issued a Certificate of Participation."
		: "Because no design entry was submitted under your registration before the December 27 deadline, a Certificate of Participation will not be issued for this edition.";

	const reasonHtml = isRejected
		? "Unfortunately, your submitted entry <strong>did not pass final approval/eligibility review</strong> for the official showcase, so it was not included in the final rankings and <strong>will not be issued a Certificate of Participation</strong>."
		: "Because <strong>no design entry was submitted</strong> under your registration before the December 27 deadline, a <strong>Certificate of Participation will not be issued</strong> for this edition.";

	const plainBody =
		`Hello ${fullName},\n\n` +
		`Thank you for your interest in the NACOSS FUOYE New Year Designathon 2027! The competition has now concluded and the official results have been published.\n\n` +
		`${reasonPlain}\n\n` +
		`You can still view the winning entries and full ranked showcase here:\n${RESULTS_CONFIG.galleryUrl}\n\n` +
		`We have more exciting NACOSS FUOYE hackathons, designathons, and tech challenges coming up soon — we'd love to see you participate and shine in the next one!\n\n` +
		`Warm regards,\nNACOSS FUOYE — Department of Computer Science`;

	const htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
         <div style="background: #0f172a; padding: 26px 24px; text-align: center; color: #ffffff;">
            <p style="margin: 0 0 6px 0; font-size: 11px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: #cbd5e1;">
               NACOSS FUOYE &bull; New Year Designathon 2027
            </p>
            <h1 style="margin: 0; font-size: 21px; font-weight: 700;">Competition Update &amp; Certificate Notice</h1>
         </div>
         <div style="padding: 28px 24px; color: #334155; line-height: 1.6; font-size: 14px;">
            <p style="margin-top: 0;">Hello <strong>${escapeResultsHtml_(fullName)}</strong>,</p>
            <p>Thank you for registering and showing interest in the <strong>NACOSS FUOYE New Year Designathon 2027</strong>! The competition has now concluded and the official results are live.</p>

            <div style="background: #f8fafc; border-left: 3px solid #64748b; padding: 14px 18px; border-radius: 6px; margin: 18px 0; font-size: 13px; color: #334155;">
               ${reasonHtml}
            </div>

            <p>We have more NACOSS FUOYE hackathons, designathons, and student challenges coming up soon — stay connected on our WhatsApp Channel so you can jump into the next one!</p>

            <div style="text-align: center; margin: 24px 0;">
               <a href="${RESULTS_CONFIG.galleryUrl}" target="_blank" style="display: inline-block; background: #039133; color: #ffffff; padding: 12px 22px; border-radius: 8px; font-weight: 600; text-decoration: none; margin: 4px;">
                  View Winning Designs &rarr;
               </a>
               <a href="${RESULTS_CONFIG.whatsappChannelUrl}" target="_blank" style="display: inline-block; background: #0f172a; color: #ffffff; padding: 12px 22px; border-radius: 8px; font-weight: 600; text-decoration: none; margin: 4px;">
                  Follow WhatsApp Channel
               </a>
            </div>

            <p style="margin-top: 24px; border-top: 1px solid #f1f5f9; padding-top: 16px; font-size: 12px; color: #94a3b8;">
               Warm regards,<br/>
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
		name: RESULTS_CONFIG.senderName,
		replyTo: RESULTS_CONFIG.replyTo,
	});
}

function escapeResultsHtml_(text) {
	if (text === null || text === undefined) return "";
	return String(text)
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#039;");
}
