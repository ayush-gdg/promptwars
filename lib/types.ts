export type Role = 'admin' | 'member';
export type TravelMode = 'car' | 'bus' | 'train' | 'flight' | 'bike' | 'walk';
export type Category =
  'stay' | 'food' | 'transport' | 'activities' | 'shopping' | 'other';
export type SplitType = 'equal' | 'exact';
export type Override = 'include' | 'exclude' | null;

export type Trip = {
  id: string;
  join_code: string;
  name: string;
  origin: string;
  destination: string;
  start_date: string;
  end_date: string;
  country_code: string;
  currency_code: string;
  minor_digits: number;
  status: 'active' | 'closed';
  created_by: string | null;
  closed_at: string | null;
  created_at: string;
};

export type Member = {
  id: string;
  trip_id: string;
  user_id?: string | null;
  name: string;
  role: Role;
  token?: string;
  joined_at: string;
  join_date: string;
  left_at: string | null;
  left_date: string | null;
  colour: string;
  created_at: string;
};

export type Stop = {
  id: string;
  trip_id: string;
  name: string;
  position: number;
  arrival_at: string | null;
  departure_at: string | null;
  stay_duration: string | null;
  notes: string | null;
  mode_to_next: TravelMode | null;
};

export type ExpenseSplit = {
  id?: string;
  expense_id?: string;
  member_id: string;
  exact_minor: number | null;
  override: Override;
};

export type Expense = {
  id: string;
  trip_id: string;
  title: string;
  amount_minor: number;
  category: Category;
  expense_date: string;
  paid_by: string;
  split_type: SplitType;
  is_fixed: boolean;
  created_by: string | null;
  created_at: string;
  splits: ExpenseSplit[];
};

export type Activity = {
  id: string;
  trip_id: string;
  actor_id: string | null;
  kind: string;
  detail: Record<string, unknown>;
  created_at: string;
};

export type TripSnapshot = {
  trip: Trip;
  members: Member[];
  stops: Stop[];
  expenses: Expense[];
  activities: Activity[];
};

export type MemberBalance = {
  memberId: string;
  paidMinor: number;
  consumedMinor: number;
  netMinor: number;
};

export type SettlementPayment = {
  from: string;
  to: string;
  amountMinor: number;
};

export type Analysis = {
  totalMinor: number;
  balances: MemberBalance[];
  category: { category: Category; minor: number; percent: number }[];
  days: { date: string; minor: number }[];
  settlement: SettlementPayment[];
};
