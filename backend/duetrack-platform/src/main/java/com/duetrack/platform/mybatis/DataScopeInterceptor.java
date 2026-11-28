package com.duetrack.platform.mybatis;

import com.duetrack.common.tenant.TenantContext;
import org.apache.ibatis.executor.Executor;
import org.apache.ibatis.mapping.MappedStatement;
import org.apache.ibatis.plugin.Interceptor;
import org.apache.ibatis.plugin.Intercepts;
import org.apache.ibatis.plugin.Invocation;
import org.apache.ibatis.plugin.Signature;
import org.apache.ibatis.session.ResultHandler;
import org.apache.ibatis.session.RowBounds;
import org.springframework.stereotype.Component;

/**
 * MyBatis interceptor that enforces tenant and data permission predicates.
 *
 * <p>TODO (business phase): rewrite the bound SQL with {@code workspace_id}, the resolved
 * {@code department_id} and owner/backup/reviewer/watcher conditions. Mappers will still pass
 * the workspace id explicitly, keeping the double-check required by SDD 5.5.
 */
@Component
@Intercepts({
        @Signature(type = Executor.class, method = "query",
                args = {MappedStatement.class, Object.class, RowBounds.class, ResultHandler.class})
})
public class DataScopeInterceptor implements Interceptor {

    @Override
    public Object intercept(Invocation invocation) throws Throwable {
        TenantContext.get();
        return invocation.proceed();
    }
}
