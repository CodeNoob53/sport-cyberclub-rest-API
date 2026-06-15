import 'dotenv/config';
import express from 'express';
import compression from 'compression';
import helmet from 'helmet';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

import swaggerSpec from './src/swagger.js';
import errorMiddleware from './src/middleware/error.js';

import playersRouter from './src/routes/players.routes.js';
import teamsRouter from './src/routes/teams.routes.js';
import organizationsRouter from './src/routes/organizations.routes.js';
import disciplinesRouter from './src/routes/disciplines.routes.js';
import tournamentsRouter from './src/routes/tournaments.routes.js';
import matchesRouter from './src/routes/matches.routes.js';
import matchTeamsRouter from './src/routes/matchTeams.routes.js';
import matchMapsRouter from './src/routes/matchMaps.routes.js';
import playerContractsRouter from './src/routes/playerContracts.routes.js';
import rosterMembershipsRouter from './src/routes/rosterMemberships.routes.js';
import tournamentParticipantsRouter from './src/routes/tournamentParticipants.routes.js';
import sponsorsRouter from './src/routes/sponsors.routes.js';
import sponsorContractsRouter from './src/routes/sponsorContracts.routes.js';
import equipmentRouter from './src/routes/equipment.routes.js';
import playerAwardsRouter from './src/routes/playerAwards.routes.js';
import externalAccountsRouter from './src/routes/externalAccounts.routes.js';
import staffRouter from './src/routes/staff.routes.js';
import trainingsRouter from './src/routes/trainings.routes.js';
import reportsRouter from './src/routes/reports.routes.js';
import extrasRouter from './src/routes/extras.routes.js';
import demoRouter from './src/routes/demo.routes.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();

app.use(compression());
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json());

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use('/api/players', playersRouter);
app.use('/api/teams', teamsRouter);
app.use('/api/organizations', organizationsRouter);
app.use('/api/disciplines', disciplinesRouter);
app.use('/api/tournaments', tournamentsRouter);
app.use('/api/matches', matchesRouter);
app.use('/api/match-teams', matchTeamsRouter);
app.use('/api/match-maps', matchMapsRouter);
app.use('/api/player-contracts', playerContractsRouter);
app.use('/api/roster-memberships', rosterMembershipsRouter);
app.use('/api/tournament-participants', tournamentParticipantsRouter);
app.use('/api/sponsors', sponsorsRouter);
app.use('/api/sponsor-contracts', sponsorContractsRouter);
app.use('/api/equipment', equipmentRouter);
app.use('/api/player-awards', playerAwardsRouter);
app.use('/api/external-accounts', externalAccountsRouter);
app.use('/api/staff', staffRouter);
app.use('/api/trainings', trainingsRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/extras', extrasRouter);
app.use('/api/demo', demoRouter);

// Serve Vite frontend in production
app.use(express.static(join(__dirname, 'client/dist')));
app.get('/{*path}', (req, res) => {
  res.sendFile(join(__dirname, 'client/dist', 'index.html'));
});

app.use(errorMiddleware);

export default app;
