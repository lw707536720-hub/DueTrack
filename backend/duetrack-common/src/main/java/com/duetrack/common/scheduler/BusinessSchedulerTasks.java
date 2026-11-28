package com.duetrack.common.scheduler;

/**
 * Boundary between the Quartz job classes in the scheduler module and the business
 * implementation in the web module. The scheduler module must never depend on web.
 */
public interface BusinessSchedulerTasks {

    /** Claims due reminder plans, delivers in-app notifications and writes delivery logs. */
    void scanReminders();

    /** Rolls recurring templates forward by one or two future periods. */
    void generateOccurrences();
}
