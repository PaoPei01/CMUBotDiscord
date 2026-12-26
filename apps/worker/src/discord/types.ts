export type DiscordModalSubmittedComponent = {
  custom_id?: string;
  type: number;
  value?: string;
};

export type DiscordModalSubmittedRow = {
  components: DiscordModalSubmittedComponent[];
  type: number;
};

export type DiscordInteraction = {
  application_id: string;
  channel?: {
    id?: string;
    parent_id?: string | null;
    type?: number;
  };
  channel_id?: string;
  data?: {
    component_type?: number;
    components?: DiscordModalSubmittedRow[];
    custom_id?: string;
    name?: string;
    options?: Array<{
      name: string;
      type: number;
      value?: string | number | boolean;
    }>;
    values?: string[];
  };
  guild_id?: string;
  id: string;
  member?: {
    nick?: string | null;
    permissions?: string;
    roles?: string[];
    user?: {
      global_name?: string | null;
      id: string;
      username?: string;
    };
  };
  message?: {
    embeds?: DiscordEmbed[];
    id: string;
  };
  token: string;
  type: number;
  user?: {
    global_name?: string | null;
    id: string;
    username?: string;
  };
};

export type DiscordEmbedField = {
  name: string;
  value: string;
  inline?: boolean;
};

export type DiscordEmbed = {
  title: string;
  color?: number;
  description?: string;
  fields: DiscordEmbedField[];
  footer?: {
    text: string;
  };
  timestamp?: string;
};

export type DiscordButtonComponent = {
  custom_id?: string;
  disabled?: boolean;
  label: string;
  style: number;
  type: 2;
  url?: string;
};

export type DiscordSelectOption = {
  default?: boolean;
  description?: string;
  emoji?: { name: string };
  label: string;
  value: string;
};

export type DiscordStringSelectComponent = {
  custom_id: string;
  max_values?: number;
  min_values?: number;
  options: DiscordSelectOption[];
  placeholder?: string;
  type: 3;
};

export type DiscordTextInputComponent = {
  custom_id: string;
  label: string;
  max_length?: number;
  min_length?: number;
  placeholder?: string;
  required?: boolean;
  style: 1 | 2;
  type: 4;
  value?: string;
};

export type DiscordActionRowComponent = {
  components: Array<
    DiscordButtonComponent | DiscordStringSelectComponent | DiscordTextInputComponent
  >;
  type: 1;
};

export type DiscordWebhookPayload = {
  components?: DiscordActionRowComponent[];
  content?: string;
  embeds?: DiscordEmbed[];
  flags?: number;
};
