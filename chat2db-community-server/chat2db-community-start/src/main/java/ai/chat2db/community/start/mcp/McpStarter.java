package ai.chat2db.community.start.mcp;

import ai.chat2db.community.tools.util.ConfigUtils;
import io.modelcontextprotocol.server.McpStatelessSyncServer;
import io.modelcontextprotocol.server.McpSyncServer;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.boot.web.context.WebServerGracefulShutdownLifecycle;
import org.springframework.context.ApplicationContext;
import org.springframework.context.event.ContextClosedEvent;
import org.springframework.context.event.EventListener;
import org.springframework.context.support.DefaultLifecycleProcessor;
import org.springframework.stereotype.Component;
import reactor.core.scheduler.Schedulers;

import java.time.Duration;

/** Coordinates MCP startup and closes desktop event streams before the web server stops. */
@ConditionalOnProperty(name = "spring.ai.mcp.server.enabled", havingValue = "true")
@Component
@Slf4j
public class McpStarter {

    private static final Duration SESSION_CLOSE_TIMEOUT = Duration.ofSeconds(1);
    private static final Duration WEB_SHUTDOWN_TIMEOUT = Duration.ofSeconds(2);

    private final ApplicationContext applicationContext;
    private final ObjectProvider<McpSyncServer> mcpSyncServerProvider;
    private final ObjectProvider<McpStatelessSyncServer> mcpStatelessSyncServerProvider;
    private volatile McpSyncServer desktopSyncServer;

    /** Resolve the MCP server variant configured for this context. */
    public McpStarter(ApplicationContext applicationContext, ObjectProvider<McpSyncServer> mcpSyncServerProvider,
                      ObjectProvider<McpStatelessSyncServer> mcpStatelessSyncServerProvider) {
        this.applicationContext = applicationContext;
        this.mcpSyncServerProvider = mcpSyncServerProvider;
        this.mcpStatelessSyncServerProvider = mcpStatelessSyncServerProvider;
    }

    /** Limit only the desktop web server's wait for requests left open after MCP cleanup. */
    @EventListener
    private void init(ApplicationReadyEvent event) {
        if (event.getApplicationContext() != applicationContext) {
            return;
        }
        log.info("Starting MCP Server");
        McpSyncServer syncServer = mcpSyncServerProvider.getIfAvailable();
        if (syncServer != null) {
            if (ConfigUtils.isDesktop() && ConfigUtils.isShowGUI()) {
                desktopSyncServer = syncServer;
                applicationContext.getBeanProvider(DefaultLifecycleProcessor.class).ifAvailable(processor ->
                        processor.setTimeoutForShutdownPhase(WebServerGracefulShutdownLifecycle.SMART_LIFECYCLE_PHASE,
                                WEB_SHUTDOWN_TIMEOUT.toMillis()));
            }
            log.info("MCP sync server initialized");
            return;
        }
        McpStatelessSyncServer statelessSyncServer = mcpStatelessSyncServerProvider.getIfAvailable();
        if (statelessSyncServer != null) {
            log.info("MCP stateless sync server initialized");
            return;
        }
        log.warn("MCP server enabled, but no compatible MCP server bean was initialized");
    }

    /** Spring publishes this event before Tomcat starts waiting for active SSE requests to finish. */
    @EventListener
    private void closeDesktopSessions(ContextClosedEvent event) {
        McpSyncServer syncServer = desktopSyncServer;
        if (syncServer == null || event.getApplicationContext() != applicationContext) {
            return;
        }
        try {
            // The WebMVC transport closes sessions on subscription, so bound the wait on a separate thread.
            syncServer.getAsyncServer().closeGracefully()
                    .subscribeOn(Schedulers.boundedElastic())
                    .block(SESSION_CLOSE_TIMEOUT);
        } catch (RuntimeException exception) {
            log.warn("Could not close desktop MCP sessions before web server shutdown: {}", exception.toString());
        }
    }
}
