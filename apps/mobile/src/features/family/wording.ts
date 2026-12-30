/** Family's own words (119b). Fee, sign-up and error words are today's, from where they already live. */
export const FAMILY = {
  title: "Family",
  children: "Your children",
  addChild: "Add a child",
  payments: "Registrations & payments",
  account: "Family & account",
  guardians: "Guardians",
  notifications: "Notifications",
  notificationsOn: "On for this phone",
  notificationsOff: "Off for this phone",
  profile: "Your profile",
  profileHint: "Name and phone number",
  seasonFee: (firstName: string): string => `${firstName}'s season fee`,
  noChildren: "No children yet",
  noChildrenBody:
    "Add your child to get started. You'll be their managing guardian, and you can invite their other guardians.",
  childGuardians: (firstName: string): string => `${firstName}'s guardians`,
  managing: "Managing guardian",
  you: (name: string): string => `${name} (you)`,
  invited: "Invited, pending",
} as const;
