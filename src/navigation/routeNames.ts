export const RouteNames = {
  SignIn: 'SignIn',
  SignUp: 'SignUp',
  ForgotPassword: 'ForgotPassword',
  ResetPassword: 'ResetPassword',
  Payment: 'Payment',
  MyPrograms: 'MyPrograms',
  ProgramDetail: 'ProgramDetail',
  Capability: 'Capability',
  SelectTest: 'SelectTest',
  Test: 'Test',
  TestResult: 'TestResult',
  ResultsList: 'ResultsList',
  ViewResults: 'ViewResults',
  InterviewSimulator: 'InterviewSimulator',
  /** First screen inside the Interview tab stack (topic list). */
  InterviewStackHome: 'InterviewStackHome',
  InterviewSectionedRun: 'InterviewSectionedRun',
  InterviewClassicRun: 'InterviewClassicRun',
  InterviewSessionReport: 'InterviewSessionReport',
  /** Same screen as InterviewSessionReport, registered on root stack for Results → report (does not switch Interview tab). */
  InterviewSessionReportRoot: 'InterviewSessionReportRoot',
  /** Bottom tab + stack: capability test results & interview session reports */
  Results: 'Results',
  Profile: 'Profile',
  AboutUs: 'AboutUs',
  ContactUs: 'ContactUs',
  TeamMember: 'TeamMember',
  // Self Discovery
  SelfDiscovery: 'SelfDiscovery',
  RiasecTest: 'RiasecTest',
  RiasecResult: 'RiasecResult',
  AiCommunication: 'AiCommunication',
} as const;
