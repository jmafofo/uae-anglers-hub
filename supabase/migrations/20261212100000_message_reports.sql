-- Chat messages can be reported (Ocean Sentinel and the website), like posts and comments.
alter table public.moderation_reports drop constraint if exists moderation_reports_target_type_check;
alter table public.moderation_reports add constraint moderation_reports_target_type_check
  check (target_type in ('thread', 'reply', 'catch_comment', 'post', 'post_comment', 'message'));
