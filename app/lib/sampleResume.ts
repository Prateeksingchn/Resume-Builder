/*
 * One complete, realistic example resume, loaded by "Load example resume" in the header.
 * The person, companies and links are fictional (example.com addresses, placeholder profiles).
 * New ids are generated on every load, so the example never collides with saved entries.
 */
import { newId, taglineText, type Achievement, type ExperienceEntry, type PersonalInfoData } from './resume';

export interface ResumeData {
  personalInfo: PersonalInfoData;
  profileSummary: string;
  experience: ExperienceEntry[];
  education: any[];
  projects: any[];
  skills: { id: string; name: string; category: string }[];
  certifications: any[];
  achievements: Achievement[];
}

export function makeSampleResume(): ResumeData {
  const taglineTags = ['Senior Backend Engineer', 'Distributed Systems', 'Payments'];

  const skillRows: [string, string[]][] = [
    ['Programming Languages', ['Go', 'TypeScript', 'Java', 'Python', 'SQL']],
    ['Backend Development', ['Node.js', 'Spring Boot', 'gRPC', 'REST APIs', 'Microservices']],
    ['Databases', ['PostgreSQL', 'Redis', 'DynamoDB', 'Elasticsearch']],
    ['Messaging & Streaming', ['Apache Kafka', 'Amazon SQS', 'Temporal']],
    ['Cloud Services', ['AWS', 'Amazon EKS', 'AWS Lambda', 'Amazon RDS']],
    ['DevOps Tools', ['Docker', 'Kubernetes', 'Terraform', 'GitHub Actions', 'Prometheus', 'Grafana']],
  ];

  return {
    personalInfo: {
      name: 'Priya Raman',
      taglineTags,
      designation: taglineText(taglineTags),
      email: 'priya.raman@example.com',
      phone: '+91 98765 43210',
      location: 'Bengaluru, India',
      portfolio: 'https://priyaraman.example.com',
      github: 'https://github.com/priya-raman-example',
      twitter: '',
      linkedin: 'https://www.linkedin.com/in/priya-raman-example',
    },
    profileSummary:
      'Backend engineer with 6 years of experience designing and running high-throughput payment and ' +
      'ledger systems in Go and Java. Led the migration of a monolithic checkout to event-driven ' +
      'services on Kafka and Kubernetes, cutting p95 latency by 45% while handling 4x peak traffic. ' +
      'Comfortable owning services end to end, from API and schema design to on-call and incident ' +
      'reviews, and mentoring engineers along the way.',
    experience: [
      {
        id: newId(),
        company: 'Finlytic Payments',
        position: 'Senior Software Engineer',
        location: 'Bengaluru',
        employmentType: 'full-time',
        startDate: '2022-03',
        endDate: '',
        current: true,
        description:
          'Tech lead for the payments platform group (9 engineers across 2 squads), owning architecture reviews and the quarterly roadmap',
        subProjects: [
          {
            id: newId(),
            name: 'Checkout Re-platforming',
            description: [
              'Split the checkout monolith into 6 Go services on Kafka, cutting p95 latency from 820ms to 450ms at 4x Black Friday peak',
              'Introduced idempotency keys and an outbox pattern, eliminating duplicate charges (previously ~40 per month)',
              'Ran the phased cut-over behind feature flags with zero customer-facing downtime',
            ].join('\n'),
          },
          {
            id: newId(),
            name: 'Double-Entry Ledger',
            description: [
              'Designed a double-entry ledger on PostgreSQL processing 3M entries/day with automated daily reconciliation',
              'Reduced month-end finance reconciliation from 5 days to under 4 hours',
            ].join('\n'),
          },
          {
            id: newId(),
            name: 'Reliability & On-call',
            description: [
              'Defined SLOs and Grafana alerting for 14 services; pages per week fell from 23 to 6',
              'Started blameless incident reviews and a runbook library adopted by three other teams',
            ].join('\n'),
          },
        ],
      },
      {
        id: newId(),
        company: 'ShopSphere',
        position: 'Software Engineer II',
        location: 'Pune',
        employmentType: 'full-time',
        startDate: '2019-07',
        endDate: '2022-02',
        current: false,
        description: [
          'Built the order-management APIs in Spring Boot serving 1.2M orders/month across web and mobile',
          'Moved product search from SQL LIKE queries to Elasticsearch, raising search conversion by 18%',
          'Cut AWS spend by 30% by right-sizing EC2 fleets and moving batch jobs to Spot instances',
          'Mentored 4 new engineers through onboarding and their first production releases',
        ].join('\n'),
        subProjects: [],
      },
      {
        id: newId(),
        company: 'CodeCraft Labs',
        position: 'Software Engineering Intern',
        location: 'Remote',
        employmentType: 'internship',
        startDate: '2019-01',
        endDate: '2019-06',
        current: false,
        description: [
          'Built an internal deployment dashboard in React and Node.js used by 40 engineers daily',
          'Added integration tests that raised API test coverage from 52% to 81%',
        ].join('\n'),
        subProjects: [],
      },
    ],
    education: [
      {
        id: newId(),
        school: 'National Institute of Technology',
        location: 'Tiruchirappalli',
        degree: 'B.Tech',
        field: 'Computer Science and Engineering',
        startDate: '2015-08',
        endDate: '2019-05',
        gpa: '8.7/10',
        coursework: 'Distributed Systems, Database Systems, Operating Systems, Computer Networks, Algorithms',
      },
    ],
    projects: [
      {
        id: newId(),
        name: 'ratelimit-go',
        techStack: 'Go, Redis, gRPC',
        url: '',
        sourceCode: 'https://github.com/priya-raman-example/ratelimit-go',
        description: [
          'Open-source distributed rate limiter (sliding window and token bucket) with a gRPC sidecar mode',
          'Handles 50k decisions/sec per node at under 1ms p99; used in production by two companies',
        ].join('\n'),
      },
      {
        id: newId(),
        name: 'Splitwise-style Expense Tracker',
        techStack: 'Next.js, TypeScript, PostgreSQL, Prisma',
        url: 'https://expenses.example.com',
        sourceCode: 'https://github.com/priya-raman-example/expense-tracker',
        description: [
          'Group expense app with debt simplification that minimises the number of settle-up payments',
          'Offline-first PWA with background sync; 1,500 monthly active users',
        ].join('\n'),
      },
    ],
    skills: skillRows.flatMap(([category, names]) => names.map((name) => ({ id: newId(), name, category }))),
    certifications: [
      {
        id: newId(),
        name: 'AWS Certified Solutions Architect – Associate',
        issuer: 'Amazon Web Services',
        date: '2023-05',
        url: '',
      },
      {
        id: newId(),
        name: 'Certified Kubernetes Application Developer (CKAD)',
        issuer: 'The Linux Foundation',
        date: '2022-11',
        url: '',
      },
    ],
    achievements: [
      {
        id: newId(),
        title: '1st Place, FinTech Hackathon',
        issuer: 'Bengaluru Tech Summit',
        date: '2023-11',
        details: 'Real-time fraud-scoring prototype, out of 220 teams',
        url: '',
      },
      {
        id: newId(),
        title: 'Spot Award for Engineering Excellence',
        issuer: 'Finlytic Payments',
        date: '2023-03',
        details: 'Zero-downtime checkout migration',
        url: '',
      },
    ],
  };
}
