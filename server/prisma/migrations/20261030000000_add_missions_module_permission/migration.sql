-- Missions and Working Outside have a dedicated Admin Portal module permission.
-- Preserve current access for every role that already has the legacy Tasks module.
update app_roles
set allowed_modules = array_append(allowed_modules, 'missions')
where allowed_modules @> array['tasks']::text[]
  and not (allowed_modules @> array['missions']::text[]);

update app_roles
set allowed_modules = array_append(allowed_modules, 'working-outside')
where allowed_modules @> array['tasks']::text[]
  and not (allowed_modules @> array['working-outside']::text[]);

-- Terminal administration is not part of the Line Manager role category.
update app_roles
set allowed_modules = array_remove(allowed_modules, 'terminal')
where category = 'line_manager'
  and allowed_modules @> array['terminal']::text[];
