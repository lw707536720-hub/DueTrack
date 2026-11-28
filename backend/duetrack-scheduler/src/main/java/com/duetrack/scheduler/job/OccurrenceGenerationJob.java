package com.duetrack.scheduler.job;

import com.duetrack.common.scheduler.BusinessSchedulerTasks;
import org.quartz.Job;
import org.quartz.JobExecutionContext;
import org.quartz.JobExecutionException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/** Rolls recurring templates forward through the business implementation in the scheduler context. */
public class OccurrenceGenerationJob implements Job {

    private static final Logger log = LoggerFactory.getLogger(OccurrenceGenerationJob.class);

    @Override
    public void execute(JobExecutionContext context) throws JobExecutionException {
        try {
            Object bean = context.getScheduler().getContext().get("businessTasks");
            if (bean instanceof BusinessSchedulerTasks tasks) {
                tasks.generateOccurrences();
            } else {
                log.warn("Business task bridge is not available; occurrence generation skipped.");
            }
        } catch (Exception failure) {
            log.error("Occurrence generation failed", failure);
            throw new JobExecutionException(failure);
        }
    }
}
