package com.duetrack.scheduler.job;

import com.duetrack.common.scheduler.BusinessSchedulerTasks;
import org.quartz.Job;
import org.quartz.JobExecutionContext;
import org.quartz.JobExecutionException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/** Delivers due reminder plans through the business implementation in the scheduler context. */
public class ReminderPlanScanJob implements Job {

    private static final Logger log = LoggerFactory.getLogger(ReminderPlanScanJob.class);

    @Override
    public void execute(JobExecutionContext context) throws JobExecutionException {
        try {
            Object bean = context.getScheduler().getContext().get("businessTasks");
            if (bean instanceof BusinessSchedulerTasks tasks) {
                tasks.scanReminders();
            } else {
                log.warn("Business task bridge is not available; reminder scan skipped.");
            }
        } catch (Exception failure) {
            log.error("Reminder plan scan failed", failure);
            throw new JobExecutionException(failure);
        }
    }
}
