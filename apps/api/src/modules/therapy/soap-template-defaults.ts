import { SoapDiscipline } from '@prisma/client';

export interface SoapTemplateFieldDef {
  key: string;
  label: string;
  type:
    | 'text'
    | 'textarea'
    | 'select'
    | 'multiselect'
    | 'number'
    | 'boolean'
    | 'tags'
    | 'abc_record'
    | 'device_list'
    | 'safety_flags';
  options?: string[];
  unit?: string;
  required?: boolean;
  placeholder?: string;
}

export interface SoapTemplateSchemaConfig {
  sharedSubjectiveFields: SoapTemplateFieldDef[];
  objectiveDomains: string[];
  disciplineObjectiveFields: SoapTemplateFieldDef[];
  sharedAssessmentFields: SoapTemplateFieldDef[];
  sharedPlanFields: SoapTemplateFieldDef[];
  supportedMetricTypes: string[];
  allowSafetyFlags?: boolean;
  allowAbcRecords?: boolean;
  allowTeleFields?: boolean;
}

const SHARED_SUBJECTIVE_FIELDS: SoapTemplateFieldDef[] = [
  {
    key: 'reportedBy',
    label: 'Reported by',
    type: 'select',
    options: ['PARENT', 'CAREGIVER', 'TEACHER', 'CLIENT'],
    required: true,
  },
  {
    key: 'generalState',
    label: "Client's general state (mood, sleep, appetite, illness, medication changes)",
    type: 'textarea',
    required: false,
  },
  {
    key: 'homePracticeStatus',
    label: 'Home practice completed',
    type: 'select',
    options: ['YES', 'PARTIAL', 'NO'],
    required: false,
  },
  {
    key: 'homePracticeDetail',
    label: 'Home practice detail',
    type: 'text',
    required: false,
  },
  {
    key: 'arrivalState',
    label: 'State at arrival (alertness, cooperation, behaviour)',
    type: 'text',
    required: false,
  },
  {
    key: 'newConcerns',
    label: 'New concerns or questions from caregiver/client',
    type: 'textarea',
    required: false,
  },
];

const SHARED_ASSESSMENT_FIELDS: SoapTemplateFieldDef[] = [
  {
    key: 'comparisonWithPrevious',
    label: 'Comparison with previous session',
    type: 'textarea',
    required: true,
  },
  {
    key: 'factorsAffectingPerformance',
    label: 'Factors affecting performance',
    type: 'tags',
    options: ['attention', 'fatigue', 'behaviour', 'environment', 'illness', 'sleep', 'audio_delay'],
    required: false,
  },
  {
    key: 'overallResponse',
    label: 'Overall response to therapy',
    type: 'textarea',
    required: true,
  },
  {
    key: 'prognosisImpression',
    label: 'Prognosis or clinical impression',
    type: 'textarea',
    required: false,
  },
];

const SHARED_PLAN_FIELDS: SoapTemplateFieldDef[] = [
  {
    key: 'nextSessionTargets',
    label: 'Targets for next session',
    type: 'textarea',
    required: true,
  },
  {
    key: 'goalChangeAction',
    label: 'Goal changes',
    type: 'select',
    options: ['CONTINUE', 'UPGRADE', 'DOWNGRADE', 'MODIFY', 'DISCHARGE'],
    required: true,
  },
  {
    key: 'strategyCueingChanges',
    label: 'Strategy or cueing changes',
    type: 'textarea',
    required: false,
  },
  {
    key: 'homeProgram',
    label: 'Home program for caregiver',
    type: 'textarea',
    required: false,
  },
  {
    key: 'frequencyAndNextDate',
    label: 'Frequency and next session date',
    type: 'text',
    required: false,
  },
  {
    key: 'referrals',
    label: 'Referrals or review date (with reason)',
    type: 'text',
    required: false,
  },
];

export function inferDisciplineFromTherapyName(name: string): SoapDiscipline {
  const lower = name.toLowerCase();
  if (lower.includes('speech') || lower.includes('voice') || lower.includes('swallow') || lower.includes('auditory')) {
    return 'SPEECH_LANGUAGE';
  }
  if (lower.includes('occupational') || /\bot\b/.test(lower)) {
    return 'OCCUPATIONAL_THERAPY';
  }
  if (lower.includes('physio')) {
    return 'PHYSIOTHERAPY';
  }
  if (lower.includes('special ed') || lower.includes('education')) {
    return 'SPECIAL_EDUCATION';
  }
  if (lower.includes('behav') || lower.includes('aba')) {
    return 'BEHAVIOUR_THERAPY';
  }
  return 'CUSTOM';
}

export function buildDefaultSoapSchemaConfig(discipline: SoapDiscipline): SoapTemplateSchemaConfig {
  switch (discipline) {
    case 'SPEECH_LANGUAGE':
      return {
        sharedSubjectiveFields: SHARED_SUBJECTIVE_FIELDS,
        objectiveDomains: [
          'Receptive language',
          'Expressive language',
          'Articulation and phonology',
          'Fluency',
          'Voice',
          'Pragmatics and social communication',
          'AAC',
          'Feeding and swallowing',
          'Auditory skills and aural rehabilitation',
        ],
        disciplineObjectiveFields: [
          { key: 'activities', label: 'Activities, techniques, materials used', type: 'textarea', required: true },
          { key: 'behaviourEngagement', label: 'Behaviour and engagement during session', type: 'text' },
          { key: 'equipmentAac', label: 'Equipment, AAC or hearing devices', type: 'tags' },
          { key: 'feedingTexture', label: 'Feeding texture / diet level & oral-motor notes', type: 'text' },
          { key: 'perceptualRating', label: 'Perceptual rating (e.g. GRBAS) or intelligibility %', type: 'text' },
          { key: 'functionalOutcome', label: 'Functional communication outcome', type: 'text' },
        ],
        sharedAssessmentFields: SHARED_ASSESSMENT_FIELDS,
        sharedPlanFields: SHARED_PLAN_FIELDS,
        supportedMetricTypes: [
          'TRIALS_CORRECT',
          'OPPORTUNITIES',
          'SAMPLE_PERCENTAGE',
          'MEASUREMENT_WITH_UNIT',
          'RATING_SCALE',
          'COUNT',
        ],
        allowSafetyFlags: true,
        allowTeleFields: true,
      };
    case 'OCCUPATIONAL_THERAPY':
      return {
        sharedSubjectiveFields: SHARED_SUBJECTIVE_FIELDS,
        objectiveDomains: [
          'Fine motor',
          'Gross motor',
          'Sensory processing',
          'ADL and self-care',
          'Visual-motor and visual perception',
          'Handwriting',
          'Self-regulation and behaviour',
          'Play skills',
        ],
        disciplineObjectiveFields: [
          { key: 'activities', label: 'Activities, techniques, materials used', type: 'textarea', required: true },
          { key: 'behaviourEngagement', label: 'Behaviour, arousal and engagement', type: 'text' },
          { key: 'graspPosture', label: 'Grasp type & posture observations', type: 'text' },
          { key: 'sensoryProfile', label: 'Observed sensory profile & effective strategies', type: 'text' },
          { key: 'equipmentSensory', label: 'Equipment / sensory tools / adaptive aids used', type: 'tags' },
        ],
        sharedAssessmentFields: SHARED_ASSESSMENT_FIELDS,
        sharedPlanFields: SHARED_PLAN_FIELDS,
        supportedMetricTypes: ['TRIALS_CORRECT', 'DURATION', 'COUNT', 'TASK_ANALYSIS', 'RATING_SCALE'],
        allowSafetyFlags: true,
        allowTeleFields: true,
      };
    case 'PHYSIOTHERAPY':
      return {
        sharedSubjectiveFields: SHARED_SUBJECTIVE_FIELDS,
        objectiveDomains: [
          'Gross motor & mobility',
          'Gait training',
          'Balance & coordination',
          'Strength & endurance',
          'Range of motion & muscle tone',
          'Pain management',
        ],
        disciplineObjectiveFields: [
          { key: 'activities', label: 'Exercises, gait training & modalities used', type: 'textarea', required: true },
          { key: 'muscleTone', label: 'Muscle tone & postural observations', type: 'text' },
          { key: 'painScore', label: 'Pain score (0-10)', type: 'number', unit: '/10' },
          { key: 'equipmentAssistive', label: 'Equipment & assistive devices (walker, orthoses)', type: 'tags' },
          { key: 'behaviourEngagement', label: 'Cooperation & endurance during session', type: 'text' },
        ],
        sharedAssessmentFields: SHARED_ASSESSMENT_FIELDS,
        sharedPlanFields: SHARED_PLAN_FIELDS,
        supportedMetricTypes: ['MEASUREMENT_WITH_UNIT', 'DURATION', 'RATING_SCALE', 'COUNT', 'TRIALS_CORRECT'],
        allowSafetyFlags: true,
        allowTeleFields: true,
      };
    case 'SPECIAL_EDUCATION':
      return {
        sharedSubjectiveFields: SHARED_SUBJECTIVE_FIELDS,
        objectiveDomains: [
          'Reading & decoding',
          'Reading comprehension',
          'Written expression & spelling',
          'Numeracy & maths',
          'Study & executive skills',
        ],
        disciplineObjectiveFields: [
          { key: 'activities', label: 'Teaching methods, readers & materials used', type: 'textarea', required: true },
          {
            key: 'languageOfInstruction',
            label: 'Language of instruction',
            type: 'select',
            options: ['English', 'Tamil', 'Bilingual (Tamil + English)'],
          },
          { key: 'behaviourEngagement', label: 'Attention, self-correction & classroom engagement', type: 'text' },
          { key: 'equipmentAids', label: 'Learning aids / visual supports used', type: 'tags' },
        ],
        sharedAssessmentFields: SHARED_ASSESSMENT_FIELDS,
        sharedPlanFields: SHARED_PLAN_FIELDS,
        supportedMetricTypes: ['TRIALS_CORRECT', 'RATE', 'COUNT', 'DURATION'],
        allowSafetyFlags: false,
        allowTeleFields: true,
      };
    case 'BEHAVIOUR_THERAPY':
      return {
        sharedSubjectiveFields: SHARED_SUBJECTIVE_FIELDS,
        objectiveDomains: [
          'Communication / manding',
          'Transitions & flexibility',
          'Self-regulation & coping',
          'Social & play skills',
          'Adaptive behaviour',
        ],
        disciplineObjectiveFields: [
          { key: 'activities', label: 'Programs, prompting & reinforcement schedule', type: 'textarea', required: true },
          { key: 'behaviourEngagement', label: 'Engagement & motivation', type: 'text' },
          { key: 'equipmentSupports', label: 'Visual schedules / token boards used', type: 'tags' },
        ],
        sharedAssessmentFields: SHARED_ASSESSMENT_FIELDS,
        sharedPlanFields: SHARED_PLAN_FIELDS,
        supportedMetricTypes: ['TRIALS_CORRECT', 'OPPORTUNITIES', 'COUNT', 'DURATION', 'TASK_ANALYSIS'],
        allowSafetyFlags: true,
        allowAbcRecords: true,
        allowTeleFields: true,
      };
    default:
      return {
        sharedSubjectiveFields: SHARED_SUBJECTIVE_FIELDS,
        objectiveDomains: ['Primary target domain', 'Functional carryover', 'Engagement & participation'],
        disciplineObjectiveFields: [
          { key: 'activities', label: 'Activities, techniques, materials used', type: 'textarea', required: true },
          { key: 'behaviourEngagement', label: 'Behaviour and engagement during session', type: 'text' },
          { key: 'equipmentTools', label: 'Equipment or tools used', type: 'tags' },
        ],
        sharedAssessmentFields: SHARED_ASSESSMENT_FIELDS,
        sharedPlanFields: SHARED_PLAN_FIELDS,
        supportedMetricTypes: [
          'TRIALS_CORRECT',
          'OPPORTUNITIES',
          'DURATION',
          'MEASUREMENT_WITH_UNIT',
          'RATING_SCALE',
          'COUNT',
        ],
        allowSafetyFlags: true,
        allowTeleFields: true,
      };
  }
}

