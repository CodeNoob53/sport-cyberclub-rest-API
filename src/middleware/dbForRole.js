import mysql from 'mysql2/promise';

const ROLE_CREDENTIALS = {
  admin: { user: 'esports_admin', password: process.env.ROLE_ADMIN_PASS },
  team_manager: { user: 'esports_team_manager', password: process.env.ROLE_MANAGER_PASS },
  coach: { user: 'esports_coach', password: process.env.ROLE_COACH_PASS },
  analyst: { user: 'esports_analyst', password: process.env.ROLE_ANALYST_PASS },
  sponsor_manager: { user: 'esports_sponsor_manager', password: process.env.ROLE_SPONSOR_PASS },
  player: { user: 'esports_player', password: process.env.ROLE_PLAYER_PASS },
  viewer: { user: 'esports_viewer', password: process.env.ROLE_VIEWER_PASS },
};

const pools = {};

export function getPoolForRole(role) {
  const creds = ROLE_CREDENTIALS[role];
  if (!creds || !creds.password) return null;
  if (!pools[role]) {
    pools[role] = mysql.createPool({
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT) || 3306,
      database: process.env.DB_NAME || 'esports_club',
      user: creds.user,
      password: creds.password,
      waitForConnections: true,
      connectionLimit: 5,
    });
  }
  return pools[role];
}
