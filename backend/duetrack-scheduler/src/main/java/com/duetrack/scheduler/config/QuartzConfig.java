package com.duetrack.scheduler.config;

import com.duetrack.common.scheduler.BusinessSchedulerTasks;
import com.duetrack.scheduler.job.OccurrenceGenerationJob;
import com.duetrack.scheduler.job.ReminderPlanScanJob;
import com.duetrack.scheduler.listener.JobExecutionAuditListener;
import org.quartz.CronScheduleBuilder;
import org.quartz.JobBuilder;
import org.quartz.JobDetail;
import org.quartz.Trigger;
import org.quartz.TriggerBuilder;
import org.springframework.boot.autoconfigure.quartz.SchedulerFactoryBeanCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.Map;

/** Registers the two business jobs, their cron triggers and the scheduler context bridge. */
@Configuration
public class QuartzConfig {

    @Bean
    SchedulerFactoryBeanCustomizer quartzCustomizer(JobExecutionAuditListener listener,
                                                    BusinessSchedulerTasks tasks) {
        return factory -> {
            factory.setGlobalJobListeners(listener);
            factory.setSchedulerContextAsMap(Map.of("businessTasks", tasks));

            JobDetail reminderJob = JobBuilder.newJob(ReminderPlanScanJob.class)
                    .withIdentity("reminderPlanScan", "duetrack")
                    .storeDurably()
                    .build();
            Trigger reminderTrigger = TriggerBuilder.newTrigger()
                    .withIdentity("reminderPlanScanTrigger", "duetrack")
                    .forJob(reminderJob)
                    .withSchedule(CronScheduleBuilder.cronSchedule("0 */5 * * * ?"))
                    .build();

            JobDetail occurrenceJob = JobBuilder.newJob(OccurrenceGenerationJob.class)
                    .withIdentity("occurrenceGeneration", "duetrack")
                    .storeDurably()
                    .build();
            Trigger occurrenceTrigger = TriggerBuilder.newTrigger()
                    .withIdentity("occurrenceGenerationTrigger", "duetrack")
                    .forJob(occurrenceJob)
                    .withSchedule(CronScheduleBuilder.cronSchedule("0 0 1 * * ?"))
                    .build();

            factory.setJobDetails(reminderJob, occurrenceJob);
            factory.setTriggers(reminderTrigger, occurrenceTrigger);
        };
    }
}
