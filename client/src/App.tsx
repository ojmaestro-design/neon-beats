import { Switch, Route, Router as BaseRouter } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";

import Home from "@/pages/Home";
import LevelSelect from "@/pages/LevelSelect";
import Game from "@/pages/Game";
import Results from "@/pages/Results";
import Community from "@/pages/Community";
import LevelEditor from "@/pages/LevelEditor";
import CreatorStudio from "@/pages/CreatorStudio";
import Settings from "@/pages/Settings";
import Credits from "@/pages/Credits";
import Challenges from "@/pages/Challenges";
import MusicLibrary from "@/pages/MusicLibrary";
import Overworld from "@/pages/Overworld";
import Profile from "@/pages/Profile";
import NeoTalk from "@/pages/NeoTalk";
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/levels" component={LevelSelect} />
      <Route path="/play/:id" component={Game} />
      <Route path="/results/:id" component={Results} />
      <Route path="/community" component={Community} />
      <Route path="/editor" component={LevelEditor} />
      <Route path="/creator" component={CreatorStudio} />
      <Route path="/settings" component={Settings} />
      <Route path="/credits" component={Credits} />
      <Route path="/challenges" component={Challenges} />
      <Route path="/music-library" component={MusicLibrary} />
      <Route path="/overworld" component={Overworld} />
      <Route path="/profile" component={Profile} />
      <Route path="/neo" component={NeoTalk} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <div className="antialiased bg-background text-foreground">
          <div className="scanlines" />
          <Toaster />
          <BaseRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Router />
          </BaseRouter>
        </div>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
