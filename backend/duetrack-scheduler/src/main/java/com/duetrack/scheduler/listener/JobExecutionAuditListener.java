package com.duetrack.scheduler.listener;

import org.quartz.JobExecutionContext;
import org.quartz.JobExecutionException;
import org.quartz.JobListener;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/** Records the start, veto and outcome of each Quartz execution for operability. */
@Component
public class JobExecutionAuditListener implements JobListener {

    private static final Logger log = LoggerFactory.getLogger(JobExecutionAuditListener.class);

    @Override
    public String getName() {
        return "duetrackJobExecutionAuditListener";
    }

    @Override
    public void jobToBeExecuted(JobExecutionContext context) {
        log.info("quartz.job.started job={} fireTime={}", context.getJobDetail().getKey(), context.getFireTime());
    }

    @Override
    public void jobExecutionVetoed(JobExecutionContext context) {
        log.warn("quartz.job.vetoed job={}", context.getJobDetail().getKey());
    }

    @Override
    public void jobWasExecuted(JobExecutionContext context, JobExecutionException jobException) {
        if (jobException != null) {
            log.error("quartz.job.failed job={}", context.getJobDetail().getKey(), jobException);
        } else {
            log.info("quartz.job.completed job={} durationMs={}",
                    context.getJobDetail().getKey(), context.getJobRunTime());
        }
    }
}
