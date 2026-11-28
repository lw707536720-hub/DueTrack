package com.duetrack.auth.application;

import com.duetrack.auth.api.UserAccount;
import com.duetrack.auth.infrastructure.AppUserMapper;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;

/**
 * Loads the account together with its role and configurable permission codes.
 *
 * <p>Authorities contain the role as {@code ROLE_<roleKey>} plus every granted
 * {@code feature:operation} code, so both coarse role checks and fine API checks work.
 */
@Service
public class DuetrackUserDetailsService implements UserDetailsService {

    private final AppUserMapper userMapper;

    public DuetrackUserDetailsService(AppUserMapper userMapper) {
        this.userMapper = userMapper;
    }

    @Override
    public UserDetails loadUserByUsername(String email) throws UsernameNotFoundException {
        UserAccount account = userMapper.findByEmail(email);
        if (account == null || account.getPasswordHash() == null) {
            throw new UsernameNotFoundException("Account not found");
        }
        List<GrantedAuthority> authorities = new ArrayList<>();
        authorities.add(new SimpleGrantedAuthority("ROLE_" + account.getRoleKey()));
        for (String code : userMapper.findPermissionCodes(account.getRoleId())) {
            authorities.add(new SimpleGrantedAuthority(code));
        }
        return User.withUsername(account.getEmail())
                .password(account.getPasswordHash())
                .authorities(authorities)
                .disabled(!"ACTIVE".equals(account.getStatus()))
                .build();
    }
}
