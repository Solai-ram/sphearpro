export interface DefaultNoticeTemplate {
  language: 'en' | 'ta';
  version: string;
  title: string;
  noticeBody: string;
  statementText: string;
  lawfulBasesSummary: string;
}

export const DEFAULT_DPDP_NOTICES: DefaultNoticeTemplate[] = [
  {
    language: 'en',
    version: '1.0',
    title: 'Patient Privacy Notice (DPDP Act, 2023)',
    noticeBody: [
      '1. Personal & Medical Data We Collect: Name, age/date of birth, gender, mobile number, address, emergency/guardian contact, clinical history, consultation notes, therapy assessments, diagnostic/audiology records, and billing details.',
      '2. Purpose of Processing: Your information is used strictly for outpatient registration, clinical consultation, speech/hearing/rehabilitation therapy planning, session documentation, appointment scheduling, billing/receipts, and legally required medical record maintenance.',
      '3. Separate Optional Communication: Promotional or marketing messages (if offered) are completely optional and kept separate from your medical care.',
      '4. Children / Minors (< 18 years): Consent must be provided by a parent or legal guardian with verifiable contact details.',
      '5. Your Rights & Withdrawal: Under the Digital Personal Data Protection (DPDP) Act, 2023, you may access, request correction of, or withdraw consent for optional/non-statutory processing at any time through the hospital front desk or Grievance Officer. Statutory medical and financial records are retained as required by applicable healthcare laws.',
    ].join('\n\n'),
    statementText:
      'I have read and understood the Privacy Notice. I understand how the hospital collects, uses and processes my personal and medical information for the stated purposes, and I consent to such processing.',
    lawfulBasesSummary:
      'Healthcare registration & clinical care: Explicit Consent (DPDP Act §6). Statutory medical records, billing/GST receipts & regulatory compliance: Legal Obligation / Legitimate Medical Use (§7).',
  },
  {
    language: 'ta',
    version: '1.0',
    title: 'நோயாளர் தனியுரிமை அறிவிப்பு (DPDP சட்டம், 2023)',
    noticeBody: [
      '1. சேகரிக்கப்படும் தனிப்பட்ட மற்றும் மருத்துவத் தகவல்கள்: பெயர், வயது/பிறந்த தேதி, பாலினம், கைபேசி எண், முகவரி, அவசர/பாதுகாவலர் தொடர்பு, மருத்துவ வரலாறு, ஆலோசனை குறிப்புகள், சிகிச்சை மதிப்பீடுகள் மற்றும் பில்லிங் விவரங்கள்.',
      '2. பயன்பாட்டின் நோக்கம்: வெளிநோயாளர் பதிவு, மருத்துவ ஆலோசனை, பேச்சு/கேட்டல்/புனர்வாழ்வு சிகிச்சை திட்டமிடல், நேர ஒதுக்கீடு, பில்லிங்/ரசீதுகள் மற்றும் சட்டரீதியான மருத்துவப் பதிவேடு பராமரிப்புக்காக மட்டுமே உங்கள் தகவல்கள் பயன்படுத்தப்படும்.',
      '3. தனிப்பட்ட விருப்பத் தொடர்புகள்: விளம்பர அல்லது சந்தைப்படுத்தல் செய்திகள் (இருப்பின்) முற்றிலும் விருப்பத்திற்குரியவை; அவை உங்கள் மருத்துவ சிகிச்சையிலிருந்து தனித்தனியாக வைக்கப்படும்.',
      '4. குழந்தைகள் / சிறார் (< 18 வயது): 18 வயதுக்குட்பட்டவர்களுக்கு பெற்றோர் அல்லது சட்டப்பூர்வ பாதுகாவலர் மட்டுமே ஒப்புதல் அளிக்க வேண்டும்.',
      '5. உங்கள் உரிமைகள் & ஒப்புதல் வாபஸ்: DPDP சட்டம், 2023-ன் கீழ் உங்கள் தகவல்களைப் பார்க்கவும், திருத்தக் கோரவும், விருப்பத் தகவல்களுக்கான ஒப்புதலை எந்த நேரத்திலும் வாபஸ் பெறவும் உங்களுக்கு உரிமை உண்டு. சட்டப்படி தேவையான மருத்துவ மற்றும் பில்லிங் ஆவணங்கள் விதிமுறைகளின்படி பாதுகாக்கப்படும்.',
    ].join('\n\n'),
    statementText:
      'தனியுரிமை அறிவிப்பை நான் படித்துப் புரிந்துகொண்டேன். குறிப்பிடப்பட்டுள்ள நோக்கங்களுக்காக மருத்துவமனை எனது தனிப்பட்ட மற்றும் மருத்துவத் தகவல்களை எவ்வாறு சேகரித்து, பயன்படுத்தி, செயலாக்குகிறது என்பதைப் புரிந்துகொண்டு, அதற்கு எனது ஒப்புதலை அளிக்கிறேன்.',
    lawfulBasesSummary:
      'மருத்துவப் பதிவு & சிகிச்சை: வெளிப்படையான ஒப்புதல் (DPDP §6). சட்டரீதியான மருத்துவப் பதிவேடுகள் & பில்லிங்: சட்டக் கடமை (§7).',
  },
];

