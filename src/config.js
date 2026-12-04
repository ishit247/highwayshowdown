// Road cross-section shared by the simulation, the track and traffic. Metres from the centre line, +d = right.
export const HALF = 5.4,        // edge line
             LIM = 6.5,         // furthest the player's centre may go
             BARRIER = 7.6,     // guard rail line (its face is 0.45 m further in)
             LANES = [-3.6, 0, 3.6],
             START_S = 30;      // where a run starts: the road is built from s = 0, so the chase and free cameras see road behind the car, not its edge
