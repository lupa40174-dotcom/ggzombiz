/*
# Грант DELETE на pvp_duels для service_role

1. Изменения привилегий
   - `pvp_duels`: выдан DELETE роли service_role — сервер игры удаляет лобби,
     из которого участник вышел до подтверждения ставки (каскадно удаляются
     и записи участников через ON DELETE CASCADE).
2. Примечания
   - RLS не меняется; игроки по-прежнему не имеют прямого доступа к таблицам PvP.
*/

GRANT DELETE ON public.pvp_duels TO service_role;