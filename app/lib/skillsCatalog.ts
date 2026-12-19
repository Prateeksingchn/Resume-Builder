/*
 * Reference list of skill names by category, used for suggestions in the Skills form.
 *
 * The first 14 category names are the ones the app has always offered. They are kept exactly
 * as they were, because saved skills store the category name and the PDF prints it as the row
 * label ("Databases: PostgreSQL, Redis"). The rest are new.
 *
 * Colours: `chip` tints the category icon on the form; `dot` is the solid colour of the marker in
 * the category dropdown (the old dots reused the pale chip background and were barely visible).
 */

export interface SkillCategory {
  name: string;
  chip: string;
  dot: string;
  /** Suggested skill names, most common first. Users can still type anything. */
  skills: string[];
}

export const SKILL_CATEGORIES: SkillCategory[] = [
  {
    name: 'Programming Languages',
    chip: 'bg-blue-100 text-blue-700',
    dot: 'bg-blue-500',
    skills: [
      'JavaScript', 'TypeScript', 'Python', 'Java', 'Go', 'C#', 'C++', 'C', 'Rust', 'Kotlin',
      'Swift', 'PHP', 'Ruby', 'Scala', 'Dart', 'Elixir', 'Haskell', 'R', 'MATLAB', 'Perl',
      'Lua', 'Objective-C', 'SQL', 'Bash', 'PowerShell', 'Solidity',
    ],
  },
  {
    name: 'Frontend Development',
    chip: 'bg-purple-100 text-purple-700',
    dot: 'bg-purple-500',
    skills: [
      'React', 'Next.js', 'Vue.js', 'Nuxt', 'Angular', 'Svelte', 'SvelteKit', 'Solid.js', 'Remix',
      'Astro', 'HTML5', 'CSS3', 'Sass', 'Tailwind CSS', 'Bootstrap', 'Material UI', 'Chakra UI',
      'shadcn/ui', 'styled-components', 'Redux', 'Redux Toolkit', 'Zustand', 'MobX',
      'React Query (TanStack Query)', 'Apollo Client', 'Webpack', 'Vite', 'Storybook',
      'Web Accessibility (WCAG)', 'Responsive Design', 'Web Performance', 'PWA',
    ],
  },
  {
    name: 'Backend Development',
    chip: 'bg-green-100 text-green-700',
    dot: 'bg-green-500',
    skills: [
      'Node.js', 'Express', 'NestJS', 'Fastify', 'Django', 'Django REST Framework', 'Flask',
      'FastAPI', 'Spring Boot', 'Spring Cloud', 'ASP.NET Core', 'Ruby on Rails', 'Laravel',
      'Gin', 'Echo', 'Phoenix', 'REST APIs', 'GraphQL', 'gRPC', 'WebSockets', 'Microservices',
      'Event-Driven Architecture', 'OAuth 2.0', 'JWT', 'OpenAPI / Swagger', 'Serverless',
    ],
  },
  {
    name: 'Databases',
    chip: 'bg-yellow-100 text-yellow-800',
    dot: 'bg-yellow-500',
    skills: [
      'PostgreSQL', 'MySQL', 'MariaDB', 'SQLite', 'Microsoft SQL Server', 'Oracle Database',
      'MongoDB', 'Redis', 'Cassandra', 'DynamoDB', 'Elasticsearch', 'OpenSearch', 'Neo4j',
      'CouchDB', 'Firebase Firestore', 'Supabase', 'CockroachDB', 'ClickHouse', 'Snowflake',
      'BigQuery', 'Pinecone', 'pgvector',
    ],
  },
  {
    name: 'Cloud Services',
    chip: 'bg-indigo-100 text-indigo-700',
    dot: 'bg-indigo-500',
    skills: [
      'AWS', 'AWS Lambda', 'Amazon EC2', 'Amazon S3', 'Amazon ECS', 'Amazon EKS', 'Amazon RDS',
      'Amazon SQS', 'Amazon SNS', 'CloudFront', 'Google Cloud Platform', 'Cloud Run',
      'Google Kubernetes Engine', 'Microsoft Azure', 'Azure Functions', 'Azure DevOps',
      'Vercel', 'Netlify', 'Cloudflare Workers', 'Heroku', 'DigitalOcean', 'Firebase',
    ],
  },
  {
    name: 'DevOps Tools',
    chip: 'bg-red-100 text-red-700',
    dot: 'bg-red-500',
    skills: [
      'Docker', 'Kubernetes', 'Helm', 'Terraform', 'Pulumi', 'Ansible', 'Jenkins',
      'GitHub Actions', 'GitLab CI/CD', 'CircleCI', 'Argo CD', 'Nginx', 'Prometheus', 'Grafana',
      'Datadog', 'New Relic', 'ELK Stack', 'OpenTelemetry', 'Sentry', 'Linux', 'CI/CD',
      'Infrastructure as Code',
    ],
  },
  {
    name: 'Version Control',
    chip: 'bg-slate-200 text-slate-700',
    dot: 'bg-slate-500',
    skills: ['Git', 'GitHub', 'GitLab', 'Bitbucket', 'Git Flow', 'Trunk-Based Development', 'Mercurial', 'SVN'],
  },
  {
    name: 'Testing',
    chip: 'bg-pink-100 text-pink-700',
    dot: 'bg-pink-500',
    skills: [
      'Jest', 'Vitest', 'Mocha', 'Chai', 'React Testing Library', 'Cypress', 'Playwright',
      'Selenium', 'Puppeteer', 'JUnit', 'Mockito', 'pytest', 'unittest', 'Postman', 'k6',
      'JMeter', 'Pact (Contract Testing)', 'TDD', 'BDD', 'Unit Testing', 'Integration Testing',
      'End-to-End Testing',
    ],
  },
  {
    name: 'UI/UX Design',
    chip: 'bg-teal-100 text-teal-700',
    dot: 'bg-teal-500',
    skills: [
      'Figma', 'Sketch', 'Adobe XD', 'Adobe Photoshop', 'Adobe Illustrator', 'InVision',
      'Wireframing', 'Prototyping', 'User Research', 'Usability Testing', 'Design Systems',
      'Information Architecture', 'Interaction Design', 'Typography',
    ],
  },
  {
    name: 'Mobile Development',
    chip: 'bg-orange-100 text-orange-700',
    dot: 'bg-orange-500',
    skills: [
      'React Native', 'Flutter', 'Expo', 'SwiftUI', 'UIKit', 'Jetpack Compose', 'Android SDK',
      'iOS SDK', 'Kotlin Multiplatform', 'Ionic', 'Capacitor', 'Xamarin', 'App Store Deployment',
      'Google Play Deployment', 'Push Notifications',
    ],
  },
  {
    name: 'Languages',
    chip: 'bg-cyan-100 text-cyan-700',
    dot: 'bg-cyan-500',
    skills: [
      'English', 'Hindi', 'Spanish', 'French', 'German', 'Mandarin', 'Japanese', 'Arabic',
      'Portuguese', 'Russian', 'Bengali', 'Marathi', 'Tamil', 'Telugu', 'Gujarati', 'Kannada',
    ],
  },
  {
    name: 'Frameworks',
    chip: 'bg-lime-100 text-lime-800',
    dot: 'bg-lime-500',
    skills: [
      'React', 'Angular', 'Vue.js', 'Next.js', 'Spring', 'Django', 'Ruby on Rails', '.NET',
      'Laravel', 'Express', 'NestJS', 'Flutter', 'Electron', 'Tauri', 'LangChain', 'TensorFlow',
      'PyTorch',
    ],
  },
  {
    name: 'Tools & IDEs',
    chip: 'bg-violet-100 text-violet-700',
    dot: 'bg-violet-500',
    skills: [
      'VS Code', 'IntelliJ IDEA', 'WebStorm', 'PyCharm', 'Android Studio', 'Xcode', 'Vim',
      'Neovim', 'Jira', 'Confluence', 'Notion', 'Linear', 'Slack', 'Postman', 'Insomnia',
      'Chrome DevTools', 'npm', 'pnpm', 'Yarn', 'ESLint', 'Prettier',
    ],
  },
  {
    name: 'Other',
    chip: 'bg-gray-200 text-gray-700',
    dot: 'bg-gray-500',
    skills: [
      'Agile', 'Scrum', 'Kanban', 'System Design', 'Data Structures & Algorithms',
      'Object-Oriented Design', 'Domain-Driven Design', 'Code Review', 'Technical Writing',
      'Mentoring', 'Stakeholder Communication', 'Problem Solving',
    ],
  },
  // ---- Added categories ----
  {
    name: 'ORM & Data Access',
    chip: 'bg-amber-100 text-amber-800',
    dot: 'bg-amber-500',
    skills: [
      'Prisma', 'TypeORM', 'Sequelize', 'Drizzle ORM', 'Mongoose', 'Knex.js', 'MikroORM',
      'Hibernate', 'JPA', 'Spring Data', 'MyBatis', 'SQLAlchemy', 'Django ORM',
      'Entity Framework', 'Dapper', 'ActiveRecord', 'GORM', 'Ecto',
    ],
  },
  {
    name: 'Animation & Motion',
    chip: 'bg-fuchsia-100 text-fuchsia-700',
    dot: 'bg-fuchsia-500',
    skills: [
      'Framer Motion', 'GSAP', 'Lottie', 'Three.js', 'React Three Fiber', 'WebGL', 'Anime.js',
      'CSS Animations', 'Rive', 'Spline', 'Adobe After Effects', 'Blender',
    ],
  },
  {
    name: 'AI & Machine Learning',
    chip: 'bg-emerald-100 text-emerald-700',
    dot: 'bg-emerald-500',
    skills: [
      'PyTorch', 'TensorFlow', 'scikit-learn', 'Keras', 'Hugging Face Transformers',
      'LangChain', 'LlamaIndex', 'OpenAI API', 'Anthropic API', 'RAG', 'Prompt Engineering',
      'Vector Search', 'NLP', 'Computer Vision', 'MLflow', 'Pandas', 'NumPy', 'Jupyter',
    ],
  },
  {
    name: 'Data Engineering',
    chip: 'bg-sky-100 text-sky-700',
    dot: 'bg-sky-500',
    skills: [
      'Apache Spark', 'Apache Airflow', 'dbt', 'Apache Flink', 'Hadoop', 'Databricks',
      'AWS Glue', 'Amazon Redshift', 'Apache Beam', 'Fivetran', 'ETL / ELT', 'Data Modeling',
      'Data Warehousing', 'Delta Lake', 'Apache Iceberg',
    ],
  },
  {
    name: 'Messaging & Streaming',
    chip: 'bg-rose-100 text-rose-700',
    dot: 'bg-rose-500',
    skills: [
      'Apache Kafka', 'RabbitMQ', 'Amazon SQS', 'Amazon Kinesis', 'Google Pub/Sub', 'NATS',
      'Redis Streams', 'Apache Pulsar', 'ActiveMQ', 'Azure Service Bus', 'MQTT', 'Celery',
      'BullMQ', 'Temporal',
    ],
  },
];

/** Colours for a category; custom categories get neutral grey. */
export function categoryStyle(name: string): Pick<SkillCategory, 'chip' | 'dot'> {
  return SKILL_CATEGORIES.find((c) => c.name === name) ?? { chip: 'bg-gray-200 text-gray-700', dot: 'bg-gray-500' };
}

/** Suggested skills for a category (none for custom categories). */
export function suggestionsFor(category: string): string[] {
  return SKILL_CATEGORIES.find((c) => c.name === category)?.skills ?? [];
}
