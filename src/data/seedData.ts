import {
  AttendanceRecord,
  AttendanceStatus,
  ClassSection,
  FollowUp,
  Student,
  Teacher,
} from '../types';
import { getPastSchoolDays } from '../utils/date';
import { hashPassword } from '../utils/hash';

export const DEMO_TEACHER_EMAIL = 'ananya.sharma@vidyamandir.edu.in';
export const DEMO_TEACHER_PASSWORD = 'Teacher@123';

function createSeededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const FIRST_NAMES = [
  'Aarav', 'Aditi', 'Advait', 'Ananya', 'Arjun', 'Avni', 'Bhavya', 'Chaitanya',
  'Darshan', 'Deepika', 'Devansh', 'Diya', 'Esha', 'Gaurav', 'Harshita', 'Ishaan',
  'Jahnvi', 'Kabir', 'Karthik', 'Kavya', 'Khushi', 'Kishan', 'Lakshmi', 'Madhav',
  'Manish', 'Meera', 'Mihir', 'Nandini', 'Nikhil', 'Nisha', 'Omkar', 'Pallavi',
  'Pranav', 'Priya', 'Raghav', 'Rhea', 'Rohan', 'Roshni', 'Sahil', 'Sakshi',
  'Samarth', 'Sanya', 'Shaurya', 'Shruti', 'Siddharth', 'Sneha', 'Tanvi', 'Utkarsh',
  'Vaibhav', 'Varsha', 'Vedant', 'Vidya', 'Vikram', 'Vanshika', 'Yash', 'Zoya',
  'Akshay', 'Amrita', 'Anirudh', 'Bhavesh', 'Charvi', 'Devika', 'Gautam', 'Hemant',
  'Ira', 'Jayesh', 'Komal', 'Kunal', 'Lavanya', 'Mayank', 'Monika', 'Neeraj',
  'Nidhi', 'Pankaj', 'Pooja', 'Pratik', 'Rachit', 'Radhika', 'Rajesh', 'Ritika',
  'Sagar', 'Saloni', 'Sandeep', 'Shivani', 'Shubham', 'Simran', 'Suhani', 'Tarun',
  'Tejas', 'Tripti',
];

const LAST_NAMES = [
  'Verma', 'Patel', 'Nair', 'Reddy', 'Kulkarni', 'Iyer', 'Deshmukh', 'Joshi',
  'Gupta', 'Mehta', 'Sharma', 'Rao', 'Chauhan', 'Malhotra', 'Bhatt', 'Tiwari',
  'Saxena', 'Kaur', 'Singh', 'Pillai', 'Menon', 'Banerjee', 'Chatterjee', 'Agarwal',
  'Mishra', 'Pandey', 'Srivastava', 'Gowda', 'Hegde', 'Bhosale',
];

const PARENT_PREFIXES = [
  'Rajesh', 'Sunita', 'Suresh', 'Kavita', 'Mahesh', 'Rekha', 'Ramesh', 'Anita',
  'Prakash', 'Geeta', 'Ashok', 'Seema', 'Dinesh', 'Meena', 'Vinod', 'Usha',
  'Manoj', 'Shobha', 'Sanjay', 'Asha', 'Nitin', 'Lata', 'Ajay', 'Neha',
  'Deepak', 'Vandana', 'Harish', 'Poonam', 'Alok', 'Renu',
];

export interface SeedPayload {
  teachers: Teacher[];
  classes: ClassSection[];
  students: Student[];
  attendance: AttendanceRecord[];
  followUps: FollowUp[];
}

export function generateSeedData(): SeedPayload {
  const rand = createSeededRandom(20261218);

  const demoTeacher: Teacher = {
    id: 'teacher-1',
    name: 'Ananya Sharma',
    email: DEMO_TEACHER_EMAIL,
    passwordHash: hashPassword(DEMO_TEACHER_PASSWORD),
  };

  const classes: ClassSection[] = [
    { id: 'class-8a', name: 'Class 8-A', teacherId: demoTeacher.id },
    { id: 'class-9b', name: 'Class 9-B', teacherId: demoTeacher.id },
    { id: 'class-10c', name: 'Class 10-C', teacherId: demoTeacher.id },
  ];

  const classPrefixes: Record<string, string> = {
    'class-8a': '8A',
    'class-9b': '9B',
    'class-10c': '10C',
  };

  const students: Student[] = [];
  let nameIdx = 0;

  for (const cls of classes) {
    const prefix = classPrefixes[cls.id];
    for (let i = 1; i <= 30; i++) {
      const firstName = FIRST_NAMES[nameIdx % FIRST_NAMES.length];
      const lastName = LAST_NAMES[(nameIdx * 7 + i) % LAST_NAMES.length];
      const parentFirst = PARENT_PREFIXES[(nameIdx * 3 + i) % PARENT_PREFIXES.length];
      nameIdx++;

      const phoneLead = 7 + Math.floor(rand() * 3); // 7, 8, or 9
      const phonePart1 = String(Math.floor(1000 + rand() * 9000));
      const phonePart2 = String(10000 + Math.floor(rand() * 90000));

      students.push({
        id: `stu-${prefix.toLowerCase()}-${String(i).padStart(2, '0')}`,
        name: `${firstName} ${lastName}`,
        classId: cls.id,
        rollNumber: `${prefix}-${String(i).padStart(2, '0')}`,
        parentName: `${parentFirst} ${lastName}`,
        parentPhone: `+91 ${phoneLead}${phonePart1} ${phonePart2}`,
      });
    }
  }

  // Designate specific students with realistic attendance challenges for demonstration
  // Chronic low attendance + recent streak
  const severeLowIds = new Set([
    'stu-8a-04',
    'stu-8a-17',
    'stu-9b-06',
    'stu-9b-22',
    'stu-10c-09',
    'stu-10c-25',
  ]);

  // Recent 3-5 consecutive absences despite decent earlier attendance
  const recentStreakIds = new Set([
    'stu-8a-11',
    'stu-9b-14',
    'stu-10c-03',
    'stu-10c-19',
  ]);

  // Borderline / moderate tardiness (around 76-82%)
  const borderlineIds = new Set([
    'stu-8a-26',
    'stu-9b-28',
    'stu-10c-12',
  ]);

  const schoolDays = getPastSchoolDays(30);
  const attendance: AttendanceRecord[] = [];

  for (const student of students) {
    const isSevere = severeLowIds.has(student.id);
    const isStreak = recentStreakIds.has(student.id);
    const isBorderline = borderlineIds.has(student.id);

    const streakLength = student.id === 'stu-9b-14' ? 5 : student.id === 'stu-8a-11' ? 4 : 3;

    schoolDays.forEach((date, dayIndex) => {
      const daysFromEnd = schoolDays.length - 1 - dayIndex;
      let status: AttendanceStatus = 'Present';

      if (isStreak && daysFromEnd < streakLength) {
        status = 'Absent';
      } else if (isSevere) {
        // ~60-68% attendance, plus occasional trailing absences
        if (daysFromEnd < 2 && rand() < 0.75) {
          status = 'Absent';
        } else {
          const r = rand();
          if (r < 0.36) status = 'Absent';
          else if (r < 0.48) status = 'Late';
          else status = 'Present';
        }
      } else if (isBorderline) {
        const r = rand();
        if (r < 0.20) status = 'Absent';
        else if (r < 0.34) status = 'Late';
        else status = 'Present';
      } else {
        // Typical student: ~91-96% attendance
        const r = rand();
        if (r < 0.055) status = 'Absent';
        else if (r < 0.11) status = 'Late';
        else status = 'Present';
      }

      const classIndex = classes.findIndex((c) => c.id === student.classId);
      const [yy, mm, dd] = date.split('-').map(Number);
      const savedDate = new Date(yy, (mm || 1) - 1, dd || 1, 9, 10 + classIndex * 12, 0);

      attendance.push({
        id: `att-${student.id}-${date}`,
        studentId: student.id,
        date,
        status,
        savedAt: savedDate.toISOString(),
        savedBy: demoTeacher.id,
      });
    });
  }

  // Create 4 sample follow-up records across different flagged students
  // Leaving several flagged students without follow-ups yet so teachers see unaddressed cases
  const d1 = schoolDays[schoolDays.length - 6] || schoolDays[0];
  const d2 = schoolDays[schoolDays.length - 3] || schoolDays[0];
  const d3 = schoolDays[schoolDays.length - 2] || schoolDays[0];
  const d4 = schoolDays[schoolDays.length - 1] || schoolDays[0];

  const followUps: FollowUp[] = [
    {
      id: 'fu-1',
      studentId: 'stu-8a-04',
      date: d1,
      actionType: 'Call Parent',
      notes: 'Spoke with mother regarding frequent Monday/Tuesday absences. Family cited seasonal agricultural work; agreed to ensure morning commute support.',
      status: 'Resolved',
      createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
    },
    {
      id: 'fu-2',
      studentId: 'stu-8a-04',
      date: d3,
      actionType: 'Counselling',
      notes: 'Conducted 1-on-1 check-in with student after recent absences. Student expressed difficulty keeping up with mathematics homework; assigned peer study buddy.',
      status: 'Open',
      createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    },
    {
      id: 'fu-3',
      studentId: 'stu-9b-14',
      date: d2,
      actionType: 'Call Parent',
      notes: 'Called guardian after 3 consecutive absences. Phone went unanswered twice; left voice message requesting urgent callback.',
      status: 'Open',
      createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
    },
    {
      id: 'fu-4',
      studentId: 'stu-10c-09',
      date: d4,
      actionType: 'Home Visit',
      notes: 'Scheduled home visit with school counselor to discuss upcoming board exam preparation and regular attendance plan with both parents.',
      status: 'Open',
      createdAt: new Date(Date.now() - 1 * 86400000).toISOString(),
    },
  ];

  return {
    teachers: [demoTeacher],
    classes,
    students,
    attendance,
    followUps,
  };
}
